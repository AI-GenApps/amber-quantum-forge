import { resolveSlot, SCENES, type SceneSlotId } from "./slots";

export interface ArtImageProps {
  readonly slot: SceneSlotId;
  readonly alt?: string;
  readonly class?: string;
  readonly files?: ReadonlyMap<string, string> | undefined;
}

/** A scene from its bundled file, else the code-drawn fallback (so the app never shows a hole). */
export function ArtImage({ slot, alt = "", class: className, files }: ArtImageProps) {
  const source = resolveSlot(slot, files);
  if (source.kind === "file") {
    return <img class={className} src={source.url} alt={alt} decoding="async" draggable={false} />;
  }
  const Fallback = SCENES[slot];
  return (
    <span
      class={className}
      data-art={slot}
      {...(alt ? { role: "img", "aria-label": alt } : { "aria-hidden": "true" })}
    >
      <Fallback class="hh-art-svg" />
    </span>
  );
}
