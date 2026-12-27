import { net } from '@pulsesync/addon-sdk'
import type {
    ReportGroup,
    Repository,
    Review,
    RemoteList,
    Draft,
    Track,
    Candidate,
    Catalog,
    AiLyricsRequest,
    AiLyricsResponse,
} from '../../../../dev/moderation/types'

export class ModerationApi {
    private lifetime = new AbortController()
    stop() {
        this.lifetime.abort()
    }
    private async request<T>(path: string, body?: object, binary = false): Promise<T> {
        const multipart = body instanceof FormData
        const response = await net
            .fetch(__MODERATION_URL__ + path, {
                method: body ? 'POST' : 'GET',
                headers: {
                    Authorization: 'Bearer ' + __MODERATION_SESSION__,
                    ...(body && !multipart ? { 'Content-Type': 'application/json' } : {}),
                },
                body: multipart ? body : JSON.stringify(body),
                signal: this.lifetime.signal,
                redirect: 'error',
                timeoutMs: 120000,
            })
            .catch((e: unknown) => {
                if (this.lifetime.signal.aborted) throw e
                throw Error('Нет связи с сервером модерации. Проверьте запуск yarn dev и обновите очередь.')
            })
        if (!response.ok) {
            const error = (await response.json().catch(() => ({}))) as { error?: string }
            throw Error(error.error ?? 'Сервер модерации · HTTP ' + response.status)
        }
        return binary ? ((await response.blob()) as T) : ((await response.json()) as T)
    }
    health() {
        return this.request('/health')
    }
    reports() {
        return this.request<ReportGroup[]>('/reports')
    }
    candidates(source: Catalog, query: string) {
        return this.request<Candidate[]>('/candidates', { source, query })
    }
    candidateAudioUrl(candidate: Candidate) {
        if (candidate.source !== 'Хитмос' || !candidate.sourceUrl) throw Error('Для этого кандидата нет прямой ссылки на аудио')
        return this.request<{ url: string }>('/candidate-audio-url', { sourceUrl: candidate.sourceUrl })
    }
    aiLyrics(request: AiLyricsRequest) {
        return this.request<AiLyricsResponse>('/ai/lyrics', request)
    }
    cachedTracks(ids: string[]) {
        return this.request<Track[]>('/track-cache/read', ids)
    }
    saveTracks(tracks: Track[], final = true) {
        return this.request('/track-cache/write', { tracks, final })
    }
    remote() {
        return this.request<RemoteList>('/remote-list')
    }
    git() {
        return this.request<Repository>('/git/status')
    }
    diff(hash: string) {
        return this.request<{ diff: string }>('/git/diff/' + hash)
    }
    push({ base, head, upstream }: Repository) {
        return this.request('/git/push', { base, head, upstream })
    }
    reject(id: string) {
        return this.request('/reports/' + id + '/reject', {})
    }
    media(id: string, kind: 'audio' | 'cover') {
        return this.request<Blob>('/tracks/' + id + '/' + kind, undefined, true)
    }
    review(id: string, draft: Draft, audio?: File, cover?: Blob) {
        const form = new FormData()
        form.append('draft', JSON.stringify(draft))
        if (audio) form.append('audio', audio)
        if (cover) form.append('cover', cover)
        return this.request<Review>('/tracks/' + id + '/preview', form)
    }
    reviewHitmos(id: string, draft: Draft, candidate: Candidate, cover?: Blob) {
        if (candidate.source !== 'Хитмос' || !candidate.sourceUrl) throw Error('Для этого кандидата нет автозагрузки аудио')
        const form = new FormData()
        form.append('draft', JSON.stringify(draft))
        form.append('sourceUrl', candidate.sourceUrl)
        if (cover) form.append('cover', cover)
        return this.request<Review>('/tracks/' + id + '/preview-hitmos', form)
    }
    accept({ id, revision }: Review) {
        return this.request('/tracks/' + id + '/accept', { revision })
    }
}
