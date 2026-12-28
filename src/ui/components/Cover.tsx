import { httpsify } from '@/utils/common'
import { CoverProps } from './alerts/spoof/spoof-alert'
import styles from '@/styles.module.scss'

export function Cover({ src, mini = false, ...props }: CoverProps) {
    const coverClass = mini ? `${styles.Cover} ${styles.MiniCover}` : styles.Cover
    if (src) {
        src = httpsify(src)

        const src300 = src.replace('%%', mini ? '30x30' : '300x300')
        const src600 = src.replace('%%', mini ? '50x50' : '600x600')
        return (
            <img
                class={coverClass}
                alt=""
                loading="eager"
                data-test-id="ENTITY_COVER_IMAGE"
                srcset={`${src300}, ${src600} 2x`}
                src={src300}
                {...props}
            />
        )
    } else {
        return (
            <div class={`${coverClass} ${styles.CoverPlaceholder}`} data-test-id="ENTITY_COVER_NULL_IMAGE" {...props}>
                <svg class={styles.Icon} focusable="false" aria-hidden="true">
                    <use xlink:href="/icons/sprite.svg#note_xs"></use>
                </svg>
            </div>
        )
    }
}
