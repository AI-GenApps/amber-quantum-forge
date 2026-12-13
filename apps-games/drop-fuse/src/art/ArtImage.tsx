import type { ComponentChildren } from "preact";
import { type SlotId, slotUrl } from "./slots";

export interface ArtImageProps {
  readonly slot: SlotId;
  readonly class?: string;
  /** Drawn in code while no art file exists for the slot. */
  readonly children?: ComponentChildren;
}

/** A decorative art slot: the bundled image when present, otherwise the fallback children. */
export function ArtImage({ slot, class: className, children }: ArtImageProps) {
  const url = slotUrl(slot);
  if (url === undefined) return <>{children}</>;
  return <img class={className} src={url} alt="" draggable={false} data-art-slot={slot} />;
}
