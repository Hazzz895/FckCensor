import { net } from '@pulsesync/addon-sdk'
import { Album, Artist, Release, RemoteList, RemoteSourceBase, Track, TracksStorage } from '@/types'
import { debug, error, log, warn } from '@/utils/logger'
import { versionSatisfies, versionsSatisfies } from '@/utils/version-utils'
import addonConfig from '../../addon.config.mjs'
import { ArtistInsertions } from './dto/artist-insertion'
import ISource, { Source } from './dto/sources/source'
import TrackReplacement from './dto/track-replacement'
import { postProcess, sources } from './main-api'
import { ADDON_FAQ_URI, DATA_LIST_URI } from '@/hooks/ui/constants'
import { showNotificationSafe } from '@/utils/ui-utils'
import { handleNotifications } from '@/ui/notifications'
import { clearStorageItem, getStorageItem, getStorageObject, setStorageItem } from '@/utils/storage'

const LOCAL_URI = `http://localhost:2007/assets/list_v2.json?name=${addonConfig.id}`

export let list: RemoteSource | null = null

export async function loadRemoteList() {
    await RemoteSource.load(DATA_LIST_URI)
    // RemoteSource.load(LOCAL_URI);
}

function mergeIntoMap<T>(target: Map<string, T>, source?: Record<string, T> | Map<string, T>) {
    if (!source) return
    const entries = source instanceof Map ? source.entries() : Object.entries(source)
    for (const [key, value] of entries) {
        if (!target.has(key)) {
            target.set(key, value)
        }
    }
}

export class MinifiedRemoteSource /*implements RemoteSourceBase*/ {
    tracks: Map<string, Track> = new Map()
    albums: Map<string, Album> = new Map()
    artists: Map<string, Artist> = new Map()
    artistsInsertions: Map<string, ArtistInsertions> = new Map()
    tracksStorages: TracksStorage[] = []

    public constructor(list: RemoteList) {
        for (const source of list.sources) {
            if (source.supportedVersions && !versionsSatisfies(addonConfig.version, source.supportedVersions)) continue;

            mergeIntoMap(this.tracks, source.tracks)
            mergeIntoMap(this.albums, source.albums)
            mergeIntoMap(this.artists, source.artists)
            mergeIntoMap(this.artistsInsertions, source.artistsInsertions)

            if (Array.isArray(source.tracksStorages)) {
                this.tracksStorages = [...source.tracksStorages, ...this.tracksStorages]

                for (const storage of source.tracksStorages ?? []) {
                    const resolveUrl = (rawUrl: string | number): string | number => {
                        return (typeof rawUrl === 'number' || (typeof rawUrl === 'string' && !rawUrl.includes('://'))) && storage.urlTemplate
                            ? storage.urlTemplate.replace('%%', String(rawUrl))
                            : rawUrl
                    }

                    if (Array.isArray(storage.trackIds)) {
                        for (const item of storage.trackIds) {
                            const trackId = String(typeof item === 'number' ? item : item.id)
                            const durationMs = typeof item === 'number' ? undefined : item.durationMs

                            if (durationMs !== undefined) {
                                const existingTrack = this.tracks.get(trackId)
                                this.tracks.set(trackId, { ...existingTrack, durationMs } as Track)
                            }
                        }
                    }

                    if (storage.tracks) {
                        for (const [trackId, replacement] of Object.entries(storage.tracks)) {
                            let durationMs: number | undefined

                            if (typeof replacement === 'object' && replacement !== null) {
                                storage.tracks[trackId] = {
                                    ...replacement,
                                    url: resolveUrl(replacement.url),
                                }
                                durationMs = replacement.durationMs
                            } else {
                                storage.tracks[trackId] = resolveUrl(replacement)
                            }

                            if (typeof durationMs === 'number') {
                                const existingTrack = this.tracks.get(trackId)
                                this.tracks.set(trackId, { ...existingTrack, durationMs } as Track)
                            }
                        }
                    }
                }
            }
        }

        postProcess(this.artistsInsertions, this.tracks, this.albums)
    }
}

export class RemoteSource extends Source {
    private static loadingPromise: Promise<RemoteSource | null> | null = null

    public static async load(url: string) {
        if (list) {
            return list
        }
        if (this.loadingPromise) {
            return this.loadingPromise
        }

        this.loadingPromise = this.loadInternal(url).finally(() => {
            this.loadingPromise = null
        })
        return this.loadingPromise
    }

    private static async loadInternal(url: string) {
        let cachedSource: RemoteSource | null = null
        const cachedListStorageKey = `CACHED_REMOTE_LIST:${url}`

        const removeCachedSource = () => {
            if (!cachedSource) return
            sources.getSourcesCollection().remove(cachedSource)
            if (list === cachedSource) {
                list = null
            }
            cachedSource = null
        }

        try {
            const cachedList = getStorageObject<RemoteList>(cachedListStorageKey)
            if (cachedList) {
                cachedSource = new RemoteSource(new MinifiedRemoteSource(cachedList))
                list = cachedSource
                sources.pushSource(cachedSource)
            }
        } catch (cacheError) {
            warn('Failed to apply cached remote list, clearing cache', cacheError)
            clearStorageItem(cachedListStorageKey)
            removeCachedSource()
        }

        try {
            const response = await net.fetch(url, { timeoutMs: 15000 })
            if (!response.ok) {
                throw new Error('Fetch failed with status ' + response.status + ': ' + response.statusText)
            }

            const json: RemoteList = await response.json()
            if (json) {
                if (Array.isArray(json.notifications)) {
                    handleNotifications(json.notifications)
                }

                const rawJson = JSON.stringify(json)
                const minifiedSource = new MinifiedRemoteSource(json)
                const freshSource = new RemoteSource(minifiedSource)

                removeCachedSource()
                list = freshSource
                sources.pushSource(list)

                try {
                    setStorageItem(cachedListStorageKey, rawJson)
                } catch (storageError) {
                    warn('Failed to cache remote list', storageError)
                    clearStorageItem(cachedListStorageKey)
                }

                log('Loaded remote list')
            } else {
                error('Failed to load remote list')
            }
        } catch (e) {
            error('Error loading remote list', e)
            if (url === DATA_LIST_URI) {
                showNotificationSafe(
                    'Не удалось загрузить список автоматических подмен. Применяются только пользовательские подмены. Включите VPN или Zapret.',
                    'error',
                    {
                        link: {
                            label: '[ Подробнее ]',
                            href:
                                ADDON_FAQ_URI +
                                '#%D0%BD%D0%B5-%D1%80%D0%B0%D0%B1%D0%BE%D1%82%D0%B0%D0%B5%D1%82-%D0%B0%D0%B2%D1%82%D0%BE%D0%BC%D0%B0%D1%82%D0%B8%D1%87%D0%B5%D1%81%D0%BA%D0%B0%D1%8F-%D0%BF%D0%BE%D0%B4%D0%BC%D0%B5%D0%BD%D0%B0--%D0%BF%D0%BE%D0%B4%D0%BC%D0%B5%D0%BD%D1%91%D0%BD%D0%BD%D1%8B%D0%B9-%D1%82%D1%80%D0%B5%D0%BA-%D0%BD%D0%B5-%D0%B2%D0%BE%D1%81%D0%BF%D1%80%D0%BE%D0%B8%D0%B7%D0%B2%D0%BE%D0%B4%D0%B8%D1%82%D1%81%D1%8F',
                        },
                        durationMs: 6e4,
                    },
                )
            }
            return null
        } finally {
            removeCachedSource()
        }

        return list
    }

    private list: MinifiedRemoteSource

    public constructor(list: MinifiedRemoteSource) {
        super()
        this.list = list
    }

    getKnownIds(type: import('@/types').SpoofableType): Iterable<string> {
        if (type === 'album') return this.list.albums.keys()
        if (type === 'artist') return new Set([...this.list.artists.keys(), ...this.list.artistsInsertions.keys()])
        const ids = new Set(this.list.tracks.keys())
        for (const storage of this.list.tracksStorages) {
            for (const id of Object.keys(storage.tracks ?? {})) ids.add(id)
            for (const item of storage.trackIds ?? []) ids.add(String(typeof item === 'number' ? item : item.id))
        }
        return ids
    }

    async buildPlayerReplacement(trackId: string): Promise<TrackReplacement | null> {
        for (const storage of this.list.tracksStorages) {
            let url = null
            if (storage.tracks && trackId in storage.tracks) {
                let o = storage.tracks[trackId]
                if (typeof o === 'object') {
                    o = o.url
                }

                if (typeof o === 'string') {
                    url = o
                } else if (typeof o === 'number') {
                    url = storage.urlTemplate?.replace('%%', String(o))
                }
            } else if (
                storage.trackIds &&
                storage.urlTemplate &&
                storage.trackIds.find(x => (typeof x === 'number' ? String(x) == trackId : String(x.id) == trackId))
            ) {
                url = storage.urlTemplate.replace('%%', trackId)
            }

            if (url) {
                return new TrackReplacement(this, url)
            }
        }
        return null
    }

    hasPlayerReplacement(trackId: string): boolean | null {
        for (const storage of this.list.tracksStorages) {
            if (
                (storage.tracks && trackId in storage.tracks) ||
                (storage.trackIds &&
                    storage.urlTemplate &&
                    storage.trackIds.find(x => (typeof x === 'number' ? String(x) == trackId : String(x.id) == trackId)))
            ) {
                return true
            }
        }
        return null
    }

    getTrackSpoof(trackId: string): Track | null {
        return this.list.tracks.get(trackId) ?? null
    }

    getAlbumSpoof(albumId: string): Album | null {
        return this.list.albums.get(albumId) ?? null
    }

    getArtistSpoof(artistId: string): Artist | null {
        return this.list.artists.get(artistId) ?? null
    }

    getArtistInsertions(artistId: string): ArtistInsertions | null {
        return this.list.artistsInsertions.get(artistId) ?? null
    }
}
