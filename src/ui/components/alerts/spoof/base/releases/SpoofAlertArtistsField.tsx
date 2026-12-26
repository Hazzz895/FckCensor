import styles from '@/styles.module.scss'
import { Artist } from '@/types'
import { CloseButton, TextField } from '@/ui/components/alerts/alerts'
import { debug } from '@/utils/logger'
import { SpoofAlertBase } from '../SpoofAlertBase'
import { SpoofAlertEntityPropertyField } from '../SpoofAlertEntityPropertyField'
import { TabbedArtist } from './TabbedArtist'
import { JSX } from '@/jsx-runtime'
import { removeTooltip } from '@/ui/tooltips'
import { findLocalArtistByName, isCustomArtistId, normalizeArtistName, storeNewLocalArtist } from '../../custom-entities/custom-entity-artists'

export function AddButton({ ...props }: JSX.HTMLAttributes) {
    const addButton = <CloseButton {...props} />
    addButton.querySelector('svg > use')!.setAttributeNS('http://www.w3.org/1999/xlink', 'href', '/icons/sprite.svg#add_xxs')
    addButton.classList.remove('YUY9QjXr1E4DQfQdMjGt')
    return addButton
}

export class SpoofAlertArtistsField extends SpoofAlertEntityPropertyField<Artist[]> {
    get remoteOnly() { return !!this.alert.externalEditor }
    public constructor(alert: SpoofAlertBase) {
        super(alert, 'artists')
        this.artists = alert.release.artists!
    }

    private onChanged?: () => void

    public setOnChangedListener(listener: () => void) {
        this.onChanged = listener
    }

    private artistNodes: TabbedArtist[] = []
    private artists

    getValue() {
        const seenCustomIds = new Set<string>()
        return this.artistNodes
            .map(x => x.getArtist())
            .filter(x => !!x)
            .filter(artist => {
                if (!isCustomArtistId(artist.id)) return true
                const id = String(artist.id)
                if (seenCustomIds.has(id)) return false
                seenCustomIds.add(id)
                return true
            })
    }

    findLocalArtistByName(name: string, except?: TabbedArtist): Artist | null {
        const key = normalizeArtistName(name)
        for (const node of this.artistNodes) {
            const artist = node === except ? undefined : node.entity
            if (artist && isCustomArtistId(artist.id) && normalizeArtistName(artist.name) === key) return artist
        }
        return findLocalArtistByName(name)
    }

    async commitNewArtists() {
        for (const node of this.artistNodes) {
            const artist = node.getNewLocalArtist()
            if (artist) await storeNewLocalArtist(artist)
        }
    }

    render(): HTMLElement {
        this._element = (
            <TextField
                Tag="div"
                style="display: flex; gap: 8px; flex-wrap: wrap"
                header="Исполнители"
                class={styles.i + ' ' + ' EditContentModal_input__8O8GH EditContentModal_field__rexIL'}
            ></TextField>
        )
        this.renderArtists()
        return this._element
    }

    hasDiffs(prop: any, originalValue?: Artist[]): boolean {
        originalValue ??= this.originalValue
        if (prop.length !== originalValue?.length) return true

        return JSON.stringify(originalValue) != JSON.stringify(prop)
    }

    renderArtists() {
        const container = this.element.querySelector('.EditContentModal_field__rexIL > .EditContentModal_input__8O8GH')!
        container.innerHTML = ''
        this.artistNodes = []

        for (const a of this.artists) {
            const artistNode = new TabbedArtist(this, a, () => this.onChanged?.())
            this.artistNodes.push(artistNode)
            artistNode.element.addEventListener('click', () => {
                this.artistNodes = this.artistNodes.filter(x => x !== artistNode)
                artistNode.element.remove()
                removeTooltip()
                this.onChanged?.()
            })
            container.appendChild(artistNode.element)
        }

        const addButton = <AddButton onclick={this.onAdd.bind(this)} />
        container.appendChild(addButton)
    }

    private onAdd(ev: MouseEvent) {
        const $new = new TabbedArtist(this, undefined, removed => {
            if (removed) {
                this.artistNodes = this.artistNodes.filter(x => x !== $new)
            }
            this.onChanged?.()
        })
        this.artistNodes.push($new)
        const p = (ev.currentTarget as HTMLElement).parentElement
        p?.insertBefore($new.element, p.lastElementChild)
        $new.focusMaybe()
    }
}
