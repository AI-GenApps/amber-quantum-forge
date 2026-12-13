import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { artUrl } from "./slots";

export interface ArtImageProps {
  readonly slot: string;
  readonly class?: string;
  /** Code-drawn stand-in used when the file is missing or fails to load. */
  readonly fallback: ComponentChildren;
}

export function ArtImage({ slot, class: className, fallback }: ArtImageProps) {
  const url = artUrl(slot);
  const [failed, setFailed] = useState(false);
  const usable = url !== undefined && !failed;
  return (
    <div
      class={`art ${className ?? ""}`}
      data-art-slot={slot}
      data-art={usable ? "file" : "fallback"}
    >
      {usable ? (
        <img src={url} alt="" draggable={false} loading="lazy" onError={() => setFailed(true)} />
      ) : (
        fallback
      )}
    </div>
  );
}
