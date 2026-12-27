import { Q_FULLSCREEN_CONTENT } from '@/hooks/ui/constants'
import { listenAddNodes, listenRemovedNodes, unlistenAddNodes, unlistenRemovedNodes } from '@/hooks/ui/observer'
import { getSdkApi } from '@/sdk/lifecycle'
import { Moderation } from './controller'
import { openEditor } from './editor'
import { WindowManager } from './windows/WindowManager'
import { reportsWindow } from './windows/ReportsWindow'
import { changesWindow } from './windows/ChangesWindow'
import { audioWindow, type AudioChoice } from './windows/AudioWindow'
import { lyricsWindow } from './windows/LyricsWindow'
import { setCensorshipMarkerProvider } from '@/hooks/ui/censorship-markers'
import styles from './moderation.module.scss'

let stop: (() => void) | undefined
export function toggleModMenu(value: boolean, disable: () => void) {
    stop?.()
    stop = undefined
    if (!value) return
    const store = new Moderation()
    const stopMarkers = setCensorshipMarkerProvider(trackId => store.getCensorshipMarkers(trackId))
    let active: HTMLElement | undefined
    let windows: WindowManager | undefined
    let close: (() => void) | undefined
    const edit = (choice?: AudioChoice) => {
        if (close || store.busy) return
        close = openEditor(
            store,
            () => {
                close = undefined
                store.changed()
            },
            choice,
        )
    }
    const audio = audioWindow(store, edit)
    const lyrics = lyricsWindow(store)
    function detach() {
        windows?.dispose()
        windows = undefined
        active = undefined
        store.changed = () => {}
    }
    function mount(parent: HTMLElement) {
        if (parent === active) return
        detach()
        active = parent
        const manager = (windows = new WindowManager(parent, getSdkApi()!.addonId))
        const reports = reportsWindow(store, () => edit(audio.choice()))
        const changes = changesWindow(store)
        const message = <span role="status" />
        manager.tools.append(<strong>Модерация</strong>)
        manager.add('queue', 'Сообщения', reports.element, (w, h) => [16, 62, Math.min(465, Math.max(345, w * 0.36)), Math.max(310, h - 180)])
        manager.add('lyrics', 'Текст', lyrics.element, (w, h) => [w - 378, 62, 362, Math.max(220, Math.min(430, h - 300))])
        const audioHeight = (h: number) => Math.max(225, Math.round((h - 280) * 0.58))
        manager.add('audio', 'Аудио', audio.element, (w, h) => [w - 378, 162, 362, audioHeight(h)])
        manager.add('changes', 'Изменения', changes.element, (w, h) => [w - 378, 174 + audioHeight(h), 362, Math.max(155, h - 280 - audioHeight(h))])
        manager.tools.append(
            <button onclick={() => store.run(() => store.load())}>Обновить</button>,
            <button onclick={() => manager.reset()}>Сброс окон</button>,
            <button onclick={disable}>Выйти</button>,
            message,
        )
        store.changed = () => {
            manager.root.setAttribute('aria-busy', String(store.busy))
            message.className = store.error ? styles.error : styles.notice
            message.textContent =
                store.error || store.message || (store.busy ? 'Подождите…' : store.progress || (store.connected ? 'Подключено' : 'Нет соединения'))
            message.title = message.textContent
            reports.render()
            lyrics.render()
            audio.render()
            changes.render()
        }
        store.changed()
    }
    const add = listenAddNodes(mount, Q_FULLSCREEN_CONTENT)
    const remove = listenRemovedNodes(el => {
        if (el === active) detach()
    }, Q_FULLSCREEN_CONTENT)
    const current = document.querySelector<HTMLElement>(Q_FULLSCREEN_CONTENT)
    if (current) mount(current)
    void store.run(() => store.load())
    stop = () => {
        unlistenAddNodes(add)
        unlistenRemovedNodes(remove)
        store.dispose()
        stopMarkers()
        audio.dispose()
        close?.()
        detach()
    }
}
