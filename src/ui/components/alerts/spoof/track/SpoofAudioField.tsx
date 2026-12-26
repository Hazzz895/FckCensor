import { ActionButton } from '@/ui/components/alerts/alerts'
import ElementWrap from '@/ui/components/ElementWrap'
import { log, error, debug } from '@/utils/logger'
import { SpoofTrackAlert } from './SpoofTrackAlert'
import styles from '@/styles.module.scss'
import { sources } from '@/api/main-api'
import { ReplacedBadge } from '@/hooks/ui/badges'
import { SpoofAlertEntityPropertyField } from '../base/SpoofAlertEntityPropertyField'
import { getAudioMetadata, reloadPlayer } from '@/utils/music'
import { localSource } from '@/api/db-api'

export async function chooseAudioFile(): Promise<File | undefined> {
    const extensions = ['.mp3', '.wav', '.ogg', '.flac']
    if (typeof window.showOpenFilePicker !== 'function') {
        return new Promise(resolve => {
            const input = document.createElement('input')
            input.type = 'file'
            input.accept = extensions.join(',')
            input.onchange = () => resolve(input.files?.[0])
            input.oncancel = () => resolve(undefined)
            input.click()
        })
    }
    try {
        const [handle] = await window.showOpenFilePicker({
            types: [{ description: 'Аудио-файлы', accept: { 'audio/*': extensions } }],
            multiple: false,
        })
        return await handle?.getFile()
    } catch (e) {
        if ((e as Error).name !== 'AbortError') throw e
    }
}

export class SpoofAudioField extends SpoofAlertEntityPropertyField<number | undefined> {
    private _file?: File
    private _changedValue?: boolean
    private durationMs?: number

    public get dispayValue() {
        return this._changedValue
    }

    public get file() {
        return this._file
    }

    private set file(value) {
        this._changedValue = this._file !== value ? !!value : this._changedValue
        this._file = value
    }

    public get hasChanges() {
        return this._changedValue !== undefined
    }

    private get hasSpoof() {
        if (this.alert.externalEditor) return !!this._file
        return !!(this._changedValue !== undefined ? this._changedValue : sources.hasPlayerReplacement(this.alert.id))
    }

    constructor(alert: SpoofTrackAlert) {
        super(alert, 'durationMs', alert.entity.durationMs)
        if (alert.externalEditor?.audio) this.file = alert.externalEditor.audio
    }

    protected render(): HTMLElement {
        return (
            <div
                class={'EditContentModal_field__rexIL ' + styles.i}
                style="display: grid; align-items: center; grid-template-columns: 1fr 1fr; gap: 24px"
            >
                <ActionButton onclick={this.onReplaceButtonClick.bind(this)} style="width: 100%">
                    {this.hasSpoof ? 'Удалить подмену аудио' : 'Подменить аудио'}
                </ActionButton>
                <div style="text-align: center">
                    <span style="overflow-wrap: anywhere">
                        {this.alert.externalEditor && this.file ? this.file.name : this.hasSpoof ? 'Аудио подменено' : 'Аудио не подменивается.'}
                    </span>
                </div>
            </div>
        )
    }

    private async onReplaceButtonClick(ev: MouseEvent) {
        if (this.alert.externalEditor) {
            if (!this.file) return this.openFilePicker()
            this.file = undefined
            this.reRenderElement()
            return
        }
        if (this._file) {
            this.file = undefined
            this.reRenderElement()
        } else if (this.hasChanges) {
            this._changedValue = undefined
            this.reRenderElement()
        } else if (sources.hasPlayerReplacement(this.alert.id)) {
            this._changedValue = false
            this.reRenderElement()
        } else if (!this.hasChanges && localSource.hasPlayerReplacementException(this.alert.id)) {
            this._changedValue = true
            this.reRenderElement()
        } else {
            this.openFilePicker()
        }
    }

    public async onApply() {
        if (this._changedValue === undefined) return

        if (this.file) {
            await localSource.pushTrackReplacement(this.alert.id, this.file)
        } else if (!this._changedValue) {
            if (localSource.hasPlayerReplacement(this.alert.id) === true) {
                await localSource.removeTrackReplacement(this.alert.id)
            } else if (sources.hasPlayerReplacement(this.alert.id)) {
                await localSource.pushTrackReplacementException(this.alert.id)
            }
        } else if (localSource.hasPlayerReplacementException(this.alert.id)) {
            await localSource.removeTrackReplacement(this.alert.id)
        }
        await reloadPlayer(this.alert.id)
    }

    private async openFilePicker() {
        try {
            const file = await chooseAudioFile()
            if (!file || (!file.type.startsWith('audio/') && !this.alert.externalEditor)) return
            this.file = file
            this.reRenderElement()
            if (this.alert.externalEditor) return
            this.durationMs = (await getAudioMetadata(file)).duration * 1000
            log('Added track ' + this.alert.entity.id + ' to local tracks')
        } catch (e) {
            error(e)
        }
    }

    getValue() {
        return this._file && this.durationMs ? this.durationMs : this.originalValue
    }

    hasDiffs(prop: any): boolean {
        if (this.alert.externalEditor) return false
        return this.hasSpoof
    }
}
