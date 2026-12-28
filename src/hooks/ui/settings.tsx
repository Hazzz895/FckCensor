import { JSX } from '@/jsx-runtime'
import styles from '@/styles.module.scss'
import { listenAddNodes, unlistenAddNodes } from './observer'
import { localSource } from '@/api/db-api'
import addonConfig from '../../../addon.config.mjs'
import { formatBytes } from '@/utils/common'
import { modals, notifications } from '@pulsesync/addon-sdk'

let listener: null | ((el: HTMLElement) => void) = null

export function toggleSettingsHook(value: boolean) {
    if ((value && listener) || (!value && !listener)) return

    if (value) {
        prepareSettingsOptions()
    } else if (listener) {
        unlistenAddNodes(listener)
    }
}

function createClearDBSettingsItem() {
    const el = <SettingsItem onclick={() => showConfirmationModal(el)}>Очистить базу данных FckCensor</SettingsItem>;
    return el;
}

export function prepareSettingsOptions() {
    listener = listenAddNodes(settingsList => {
        settingsList.insertBefore(
            createClearDBSettingsItem(),
            settingsList.children[1],
        )
    }, '[data-test-id="SETTINGS_LIST"]')
}

async function showConfirmationModal(settingsItem?: HTMLElement) {
    const confirmed = await modals.confirm({
        title: `Вы действительно хотите очистить базу данных аддона ${addonConfig.name}?`,
        message: `Это очистит все пользовательские данные аддона ${addonConfig.name}, а именно подмены информации о альбомах, исполнителях, треках (и их аудиопотоки), которые были подменены вручную через окна подмены. Это действие невозможно отменить.`,
    })

    if (confirmed) {
        await localSource.deleteDb()
        notifications.info('База данных FckCensor очищена.')
        settingsItem?.replaceWith(createClearDBSettingsItem())
    }
}

export function SettingsItem({ children, onclick }: JSX.HTMLAttributes) {
    return (
        <li fckcensorsettings class="Settings_item__Ksa9h">
            <button
                class={`${styles.Button} ${styles.SettingsButton}`}
                type="button"
                aria-live="off"
                aria-busy="false"
                onclick={onclick}
            >
                <span>
                    <span>{children}</span>
                    <br />
                    <span class={styles.SecondaryText}>
                        {`Хранится ${localSource.albumSpoofs.size + localSource.artistSpoofs.size + localSource.trackSpoofs.size + localSource.replacementsTrackIds.length} подмен (${formatBytes(localSource.getTracksAudioSize())})`}
                    </span>
                </span>
                <svg class={styles.Icon} focusable="false" aria-hidden="true">
                    <use xlink:href="/icons/sprite.svg#arrowRight_xs"></use>
                </svg>
            </button>
        </li>
    )
}
