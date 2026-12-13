import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { artUrl, type SlotId } from "./slots";

export interface ArtImageProps {
  readonly slot: SlotId;
  /** Drawn when the slot has no bundled file, or the file fails to load. */
  readonly fallback: ComponentChildren;
  readonly class?: string;
}

/** Slots that are not stretched over their parent: the daily medallion keeps its 84 px badge size. */
const SLOT_STYLE: Partial<Record<SlotId, Record<string, string>>> = {
  "daily-medallion": { display: "block", width: "84px", height: "84px", objectFit: "contain" },
};

/** A decorative slot image with a code-drawn fallback; the image itself is hidden from screen readers. */
export function ArtImage({ slot, fallback, class: className }: ArtImageProps) {
  const url = artUrl(slot);
  const [failed, setFailed] = useState(false);
  if (url === null || failed) return <>{fallback}</>;
  return (
    <img
      class={className ?? (SLOT_STYLE[slot] === undefined ? "tt-art" : undefined)}
      style={SLOT_STYLE[slot]}
      src={url}
      alt=""
      aria-hidden="true"
      draggable={false}
      onError={() => setFailed(true)}
    />
  );
}
