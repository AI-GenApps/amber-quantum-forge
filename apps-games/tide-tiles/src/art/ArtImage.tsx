import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { artUrl, type SlotId } from "./slots";

export interface ArtImageProps {
  readonly slot: SlotId;
  /** Drawn when the slot has no bundled file, or the file fails to load. */
  readonly fallback: ComponentChildren;
  readonly class?: string;
}

/** A decorative slot image with a code-drawn fallback; the image itself is hidden from screen readers. */
export function ArtImage({ slot, fallback, class: className }: ArtImageProps) {
  const url = artUrl(slot);
  const [failed, setFailed] = useState(false);
  if (url === null || failed) return <>{fallback}</>;
  return (
    <img
      class={className ?? "tt-art"}
      src={url}
      alt=""
      aria-hidden="true"
      draggable={false}
      onError={() => setFailed(true)}
    />
  );
}
