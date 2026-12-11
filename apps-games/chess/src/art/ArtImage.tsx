import { resolveSlot, type SlotId } from "./slots";

export interface ArtImageProps {
  readonly slot: SlotId;
  readonly alt?: string;
  readonly class?: string;
  readonly size?: number;
  readonly fill?: boolean;
  readonly files?: ReadonlyMap<string, string> | undefined;
  /** Draw the code-drawn scene even when a bundled file exists (themes other than Shatranj). */
  readonly codeDrawn?: boolean;
}

export function ArtImage({
  slot,
  alt = "",
  class: className,
  size,
  fill = false,
  files,
  codeDrawn = false,
}: ArtImageProps) {
  const source = resolveSlot(slot, codeDrawn ? new Map() : files);
  const width = size ?? source.slot.width;
  const height = size === undefined ? source.slot.height : size;
  const sizing = width > 0 && !fill ? { width, height } : {};
  const stretch = width <= 0 || fill;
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
        stretch
          ? { display: "block", width: "100%", height: "100%" }
          : { display: "inline-block", width: `${width}px`, height: `${height}px` }
      }
    >
      <Fallback class="ch-art-svg" />
    </span>
  );
}
