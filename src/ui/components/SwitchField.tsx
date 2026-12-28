import { SpoofAlertBase } from './alerts/spoof/base/SpoofAlertBase'
import { SpoofAlertEntityPropertyField } from './alerts/spoof/base/SpoofAlertEntityPropertyField'
import styles from '@/styles.module.scss'

export class SwitchField extends SpoofAlertEntityPropertyField<boolean> {
    public constructor(
        alert: SpoofAlertBase,
        protected _label: string,
        propertyName?: string,
        private _value: boolean = false,
        private _disabled: boolean = false,
    ) {
        super(alert, propertyName, _value)
    }

    set disabled(v: boolean) {
        this._disabled = v
        this.updateSwitchButtonState()
        this.updateLabel()
    }

    get disabled() {
        return this._disabled
    }

    set value(v: boolean) {
        this._value = v
        this.updateSwitchButtonState()
    }

    get value() {
        return this._value
    }

    set label(v: string) {
        this._label = v
        this.updateLabel()
    }

    get label() {
        return this._label
    }

    private switchButton?: HTMLElement

    private labelElement?: HTMLElement

    protected render(): HTMLElement {
        const el = (
            <div class={`${styles.Switch} ${styles.Field}`}>
                {(this.labelElement = <span aria-hidden="true" />)}
                {
                    (this.switchButton = (
                        <button
                            class={styles.SwitchButton}
                            type="button"
                            role="switch"
                            aria-checked={String(this._value)}
                            aria-live="off"
                            aria-busy="false"
                            onclick={() => (this.value = !this.value)}
                        >
                            <span class={styles.SwitchThumb} aria-hidden="true" />
                        </button>
                    ))
                }
            </div>
        )
        this.updateSwitchButtonState()
        this.updateLabel()
        return el
    }

    private updateSwitchButtonState() {
        if (this.switchButton) {
            this.switchButton.setAttribute('aria-checked', String(this.value))

            this.switchButton.toggleAttribute('disabled', this.disabled)
        }
    }

    private updateLabel() {
        if (this.labelElement) {
            this.labelElement.textContent = this.label
            this.labelElement.title = this.label
        }
        this.switchButton?.setAttribute('aria-label', this.label)
    }

    getValue() {
        return this.value
    }

    hasDiffs(prop: any): boolean {
        return this.value != this.originalValue
    }
}
