import { toggleModMenu } from './mod-menu'
import { IS_MODERATION_BUILD } from '@/../build-info'

let moderationMode = false

export function isModerationMode() {
    return moderationMode
}

export function setIsModerationMode(value: boolean) {
    if (!IS_MODERATION_BUILD || value === moderationMode) return
    moderationMode = value
    toggleModMenu(value, () => setIsModerationMode(false))
    document.querySelectorAll('[data-test-id="MODERATION_MODE"]').forEach(button => {
        button.textContent = (value ? 'Выключить' : 'Включить') + ' режим модерации'
    })
}
