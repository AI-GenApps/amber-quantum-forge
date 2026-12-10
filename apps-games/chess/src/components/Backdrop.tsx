import { ArtImage } from "../art/ArtImage";
import type { SlotId } from "../art/slots";

export function Backdrop({ slot }: { readonly slot: SlotId }) {
  return (
    <div class="ch-backdrop" data-backdrop-slot={slot} aria-hidden="true">
      <ArtImage slot={slot} class="ch-backdrop-art" />
    </div>
  );
}
