import { Album, Track } from '@/types'
import { SpoofEntityWithArtistsAlert } from '../base/releases/SpoofEntityWithArtistsAlert'
import { sources } from '@/api/main-api'
import { localSource } from '@/api/db-api'
import { debug, error } from '@/utils/logger'
import { spoofAllNodesFor } from '@/utils/ui-utils'
import { SpoofAlertAlbumTrackListField } from './SpoofAlertAlbumTrackListField'
import { SwitchField } from '@/ui/components/SwitchField'
import { reloadAlbumPage } from '@/ui/albums'
import FaqButton from '@/ui/components/FaqButton'

export class SpoofAlbumAlert extends SpoofEntityWithArtistsAlert<Album> {
    public constructor(data: Album, scrim?: HTMLElement, title: string = 'Подмена альбома') {
        super(data, 'album', title, scrim)
    }

    declare private spoofVolumesArtistsSwitch: SwitchField

    private originalVolumesId?: string

    protected getChildren() {
        const fckCensorData = this.album.__fckCensor ?? sources.getFckCensorData('album', this.id)
        this.spoofVolumesArtistsSwitch = new SwitchField(
            this,
            <span style='display: inline-flex'>
                Подменить исполнителей для треков
                <FaqButton anchor='что-делает-переключатель-подменить-исполнителей-для-треков' description='Нажмте, чтобы узнать что делает этот переключатель'/>
            </span>,
            undefined,
            !!fckCensorData?.replaceArtistsInAlbumVolumes,
        );

        const el = (
            <div>
                {super.getChildren()}
                {this.spoofVolumesArtistsSwitch.element}
                {this.addPropertyField(new SpoofAlertAlbumTrackListField(this))}
            </div>
        )
        this.updateSpoofVolumesArtistsSwitch()
        this.artistsField.setOnChangedListener(this.onArtistAdd.bind(this))
        return el
    }

    private updateSpoofVolumesArtistsSwitch(): boolean {
        const originalArtists = sources.getFckCensorData('album', this.id)?.originalValues?.artists ?? this.album.artists
        const show = this.artistsField.hasDiffs(this.artistsField.getValue(), originalArtists)
        this.spoofVolumesArtistsSwitch.disabled = !show
        return show
    }

    private onArtistAdd() {
        this.updateSpoofVolumesArtistsSwitch()
    }

    protected forceSpoof() {
        return this.spoofVolumesArtistsSwitch.hasDiffs(this.spoofVolumesArtistsSwitch.value)
    }

    protected async onApply(spoofData: Album) {
        this.originalVolumesId = this.getVolumesId()
        if (this.spoofVolumesArtistsSwitch.value) {
            spoofData.__fckCensor ??= {}
            spoofData.__fckCensor.replaceArtistsInAlbumVolumes = true
        }
        await localSource.pushAlbumSpoof(spoofData, this.id)
        await spoofAllNodesFor('album', this.id)
    }

    protected async onSpoofRemove() {
        this.originalVolumesId = this.getVolumesId()
        await localSource.removeAlbumSpoof(this.id)
    }

    protected async afterSpoofChanged() {
        const before = this.originalVolumesId ?? ''
        const after = this.getVolumesId()

        if (before === after) return

        try {
            await reloadAlbumPage(this.id)
        } catch (e) {
            error(e)
        }
    }

    private getVolumesId(volumes?: Track[][] | null): string {
        volumes ??= sources.getAlbumSpoof(this.id)?.volumes
        if (!volumes || volumes.length === 0) return ''
        return volumes.map(disk => disk.map(t => String(t.id)).join(',')).join('|')
    }

    protected getPrevSpoofedData() {
        return sources.getAlbumSpoof(this.id)
    }
}
