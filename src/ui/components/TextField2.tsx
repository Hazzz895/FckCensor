import ElementWrap from "./ElementWrap";
import styles from "@/styles.module.scss"
import { IGetValue } from "./IGetValue";

class TextField2 extends ElementWrap implements IGetValue<string> {
    public constructor(public placeholder?: string, public header?: string, private value?: string) {
        super();
    }

    private input?: HTMLInputElement

    protected createInput() {
        const input = document.createElement('input')
        input.className = styles.i
        input.placeholder = this.placeholder ?? ''
        input.value = this.value ?? ''
        return (this.input = input)
    }

    public getValue() {
        return this.input?.value ?? ''
    }

    public setValue(value: string) {
        this.value = value;
        if (this.input) {
            this.input.value = value
        }
    }

    protected render(): HTMLElement {
        return (
            <div class={styles.Field}>
                {this.header ? <div class={styles.FieldLabel}>{this.header}</div> : null}
                {this.createInput()}
            </div>
        )
    }

    public reRenderElement() {
        this.value = this.getValue()
        return super.reRenderElement()
    }
}
