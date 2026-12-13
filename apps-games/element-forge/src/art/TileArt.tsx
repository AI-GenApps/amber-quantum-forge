import { ELEMENTS } from "@web-games/element-forge-core";
import { useState } from "preact/hooks";
import { CATALYST_DRAWING, DRAWINGS } from "./drawings";
import { CATALYST_ART_ID, tileArtUrl } from "./slots";

export interface TileArtProps {
  /** Tier 0..11, or -1 for the catalyst. */
  readonly tier: number;
  readonly class?: string;
}

/** The picture on a tile: the bundled image of its slot, or the code drawing as fallback. */
export function TileArt({ tier, class: className }: TileArtProps) {
  const id = tier < 0 ? CATALYST_ART_ID : (ELEMENTS[tier]?.id ?? CATALYST_ART_ID);
  const url = tileArtUrl(id);
  const [failed, setFailed] = useState(false);
  if (url && !failed) {
    return (
      <img
        class={className ?? "ef-art"}
        src={url}
        alt=""
        draggable={false}
        onError={() => setFailed(true)}
      />
    );
  }
  const Drawing = tier < 0 ? CATALYST_DRAWING : (DRAWINGS[tier] ?? CATALYST_DRAWING);
  return (
    <svg class={className ?? "ef-art"} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <Drawing />
    </svg>
  );
}
