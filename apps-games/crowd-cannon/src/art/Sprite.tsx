import { atlasIdOf, atlasOf, imageUrl } from "./files";

export interface SpriteProps {
  /** Frame name, e.g. `champion-kiln-golem`. */
  readonly frame: string;
  /** Rendered height in CSS pixels; the width keeps the frame's aspect. */
  readonly height: number;
  readonly label?: string;
  /** Colour of the code-drawn stand-in shown while the frame is missing. */
  readonly color?: string;
}

/** A frame of the generated atlases as a CSS background, with a code-drawn disc when it is missing. */
export function Sprite({ frame, height, label, color = "#7A4DCB" }: SpriteProps) {
  const id = atlasIdOf(frame);
  const atlas = atlasOf(id);
  const entry = atlas?.frames[frame];
  const url = imageUrl(`atlas-${id}.png`);
  const aria = label
    ? { role: "img" as const, "aria-label": label }
    : { "aria-hidden": true as const };
  if (!atlas || !entry || !url) {
    return (
      <span
        class="cc-sprite cc-sprite--fallback"
        style={{ width: `${height}px`, height: `${height}px`, background: color }}
        {...aria}
      />
    );
  }
  const scale = height / entry.frame.h;
  return (
    <span
      class="cc-sprite"
      style={{
        width: `${Math.round(entry.frame.w * scale)}px`,
        height: `${height}px`,
        backgroundImage: `url(${url})`,
        backgroundSize: `${atlas.meta.size.w * scale}px ${atlas.meta.size.h * scale}px`,
        backgroundPosition: `-${entry.frame.x * scale}px -${entry.frame.y * scale}px`,
      }}
      {...aria}
    />
  );
}
