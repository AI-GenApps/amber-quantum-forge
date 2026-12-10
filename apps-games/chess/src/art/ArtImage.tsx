import { resolveSlot, type SlotId } from "./slots";

export interface ArtImageProps {
  readonly slot: SlotId;
  readonly alt?: string;
  readonly class?: string;
  readonly size?: number;
  readonly files?: ReadonlyMap<string, string> | undefined;
}

export function ArtImage({ slot, alt = "", class: className, size, files }: ArtImageProps) {
  const source = resolveSlot(slot, files);
  const width = size ?? source.slot.width;
  const height = size === undefined ? source.slot.height : size;
  const sizing = width > 0 ? { width, height } : {};
  if (source.kind === "file") {
    return (
      <img
        class={className}
        src={source.url}
        alt={alt}
        decoding="async"
        draggable={false}
        {...sizing}
      />
    );
  }
  const Fallback = source.slot.Fallback;
  return (
    <span
      class={className}
      data-art={slot}
      {...(alt ? { role: "img", "aria-label": alt } : { "aria-hidden": "true" })}
      style={
        width > 0
          ? { display: "inline-block", width: `${width}px`, height: `${height}px` }
          : { display: "block", width: "100%", height: "100%" }
      }
    >
      <Fallback class="ch-art-svg" />
    </span>
  );
}
