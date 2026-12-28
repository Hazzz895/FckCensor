import { listenAddNodes } from '@/hooks/ui/observer'
import { JSX } from '@/jsx-runtime'
import sharedStyles from '@/styles.module.scss'
import { isModerationMode, setIsModerationMode } from './admin'
import { getSdkApi } from '@/sdk/lifecycle'
import { Q_FULLSCREEN_CONTENT } from '@/hooks/ui/constants'
import styles from './moderation.module.scss'

export function prepareModerationOptions() {
    listenAddNodes(devPanel => {
        updateModerationModeOption(devPanel)
    }, '.DevPanel_panel__LnoO2')
    listenAddNodes(fullscreen => {
        if (fullscreen.querySelector('[data-fckcensor-toggle]')) return
        fullscreen.append(
            <div data-pulsesync-addon-scope={getSdkApi()?.addonId} data-fckcensor-toggle="">
                <button type="button" class={styles.launch} onclick={() => setIsModerationMode(true)}>
                    Модерация
                </button>
            </div>,
        )
    }, Q_FULLSCREEN_CONTENT)
    getSdkApi()?.onCleanup(() => {
        setIsModerationMode(false)
        document.querySelectorAll('[data-test-id="MODERATION_MODE"],[data-fckcensor-toggle]').forEach(x => x.remove())
    })
}

function updateModerationModeOption(panel: HTMLElement) {
    let button = panel.querySelector('[data-test-id="MODERATION_MODE"]')
    if (!button) {
        button = (
            <DevPanelOption
                data-test-id="MODERATION_MODE"
                onclick={() => {
                    setIsModerationMode(!isModerationMode())
                    updateModerationModeOption(panel)
                }}
            />
        )
        panel.appendChild(button)
    }
    button.textContent = (isModerationMode() ? 'Выключить' : 'Включить') + ' режим модерации'
}

export function DevPanelOption({ children, ...props }: JSX.HTMLAttributes) {
    return (
        <button
            class={`${sharedStyles.Button} ${sharedStyles.MenuButton} DevPanel_block__SJ_76`}
            type="button"
            aria-live="off"
            aria-busy="false"
            {...props}
        >
            {children}
        </button>
    )
}
