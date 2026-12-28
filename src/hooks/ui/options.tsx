import { JSX } from '@/jsx-runtime'
import styles from '@/styles.module.scss'
import { listenAddNodes } from './observer'
import { getEntityIdFromNode, getContextMenuSource } from '@/utils/ui-utils'
import { createAlbumSpoofAlertFor, createArtistSpoofAlertFor, createTrackSpoofAlertFor } from '@/ui/components/alerts/spoof/spoof-alert'
import type { Album } from '@/types'
import type { TrackMenuItem, AlbumMenuItem } from '@pulsesync/addon-sdk'
import { getTracks, getAlbumTracks, getArtist } from '@/utils/music'
import { IS_MODERATION_BUILD } from '../../../build-info'
import { prepareModerationOptions } from '@/dev/moderation/options'

async function editTrack(id: string) {
    const [track] = await getTracks(id)
    createTrackSpoofAlertFor(undefined, undefined, track ?? null)
}
export async function editAlbum(id: string, album?: Omit<Album, 'id'> & { id: string | number }) {
    const albumData =
        album && Array.isArray(album.artists) ? { ...album, id: Number(album.id), volumes: undefined } : await getAlbumTracks(id)
    createAlbumSpoofAlertFor(undefined, albumData)
}
export const trackMenuItems: TrackMenuItem[] = [
    {
        id: 'spoof-track',
        label: 'Подменить трек',
        icon: 'edit',
        position: 3,
        onClick: ({ track }) => editTrack(track.id),
    },
]
export const albumMenuItems: AlbumMenuItem[] = [
    {
        id: 'spoof-album',
        label: 'Подменить альбом',
        icon: 'edit',
        position: 3,
        onClick: ({ album }) => editAlbum(String(album.id), album),
    },
]
export function prepareOptions() {
    listenAddOptionsMenu(artistOptionsMenu => {
        const artistHeaderRoot = getContextMenuSource(artistOptionsMenu, '.ArtistPage_content__iZHVN')
        if (!artistHeaderRoot) return
        const artistId = getEntityIdFromNode(artistHeaderRoot, 'artist')
        if (!artistId) return
        const option = (
            <SpoofOption
                label="Подменить исполнителя"
                onclick={async (el: HTMLElement) => createArtistSpoofAlertFor(el, await getArtist(artistId))}
            />
        )
        const nextItem = artistOptionsMenu.querySelectorAll('[role="menuitem"]')[3]
        if (nextItem) nextItem.before(option)
        else artistOptionsMenu.appendChild(option)
    }, 'artist')

    if (IS_MODERATION_BUILD) {
        prepareModerationOptions()
    }
}

function listenAddOptionsMenu(listener: (el: HTMLElement) => void, type: 'artist' | 'track' | 'album') {
    listenAddNodes(listener, `[data-test-id="${type.toUpperCase()}_CONTEXT_MENU"]:not(:has([fckcensoroption]))`)
}

export interface OptionAttributes extends JSX.HTMLAttributes {
    label: string
    icon: string
    onclick?: (ev: MouseEvent) => void
}

function SpoofOption({ label, onclick, ...props }: any) {
    return <Option label={label} onclick={ev => onclick(ev.currentTarget)} icon="edit_xxs" {...props} />
}

export function Option({ label, icon, onclick }: OptionAttributes) {
    return (
        <button
            onclick={onclick}
            fckcensoroption
            class={`${styles.Button} ${styles.MenuButton}`}
            type="button"
            role="menuitem"
            data-test-id="CONTEXT_MENU_SPOOF_BUTTON"
            tabindex="-1"
            aria-live="off"
            aria-busy="false"
        >
            <svg class={styles.Icon} focusable="false" aria-hidden="true">
                <use xlink:href={`/icons/sprite.svg#${icon}`}></use>
            </svg>
            {label}
        </button>
    )
}
