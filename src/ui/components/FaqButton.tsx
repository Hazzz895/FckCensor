import { ADDON_FAQ_URI } from "@/hooks/ui/constants";
import ElementWrap from "./ElementWrap";
import { Badge } from "@/hooks/ui/badges";

export default function FaqButton({ anchor, description }: { anchor: string, description: string }) {
    if (!anchor.includes('%')) {
        anchor = encodeURIComponent(anchor);
    }

     return <a
                target="_blank"
                rel="noreferrer noopener"
                class="buOTZq_TKQOVyjMLrXvB Meta_root_withSecondaryColor___uENY"
                href={
                    ADDON_FAQ_URI + '#' + anchor
                }
            >
                <Badge icon="info_xxs" description={description} />
            </a>
}