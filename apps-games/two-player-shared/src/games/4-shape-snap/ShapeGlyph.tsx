import type { Item, Shape, Tint } from "@web-games/two-player-core/games/4-shape-snap";
import { fill } from "../../i18n";
import { text } from "./messages";

/** The five tints, in the shared palette, as fill colours. */
const TINT_COLOUR: Readonly<Record<Tint, string>> = {
  coral: "#ff6b57",
  blue: "#4f9dff",
  teal: "#2ec4b6",
  butter: "#ffd166",
  violet: "#a47bff",
};

const star = (): string => {
  const points: string[] = [];
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? 40 : 17;
    const angle = (Math.PI * i) / 5 - Math.PI / 2;
    points.push(
      `${(50 + radius * Math.cos(angle)).toFixed(1)},${(54 + radius * Math.sin(angle)).toFixed(1)}`,
    );
  }
  return points.join(" ");
};

const STAR = star();

const body = (shape: Shape, fill: string) => {
  const paint = { fill, stroke: "#14162b", "stroke-width": 4, "stroke-linejoin": "round" } as const;
  switch (shape) {
    case "disc":
      return <circle cx="50" cy="50" r="34" {...paint} />;
    case "triangle":
      return <path d="M50 14L88 80H12Z" {...paint} />;
    case "square":
      return <rect x="19" y="19" width="62" height="62" rx="9" {...paint} />;
    case "star":
      return <polygon points={STAR} {...paint} />;
    case "drop":
      return (
        <path
          d="M50 10C50 10 22 44 22 63C22 79 34 90 50 90C66 90 78 79 78 63C78 44 50 10 50 10Z"
          {...paint}
        />
      );
    case "bolt":
      return <path d="M58 8L22 56H45L38 92L78 42H55Z" {...paint} />;
  }
};

export interface ShapeGlyphProps {
  item: Pick<Item, "shape" | "tint"> & Partial<Pick<Item, "tilt" | "scale">>;
  /** Pixel size of the square drawing. */
  size: number;
}

/** One item: a flat rounded shape with a thin ink outline, drawn in code. Tilt and scale are only looks. */
export function ShapeGlyph({ item, size }: ShapeGlyphProps) {
  const tilt = item.tilt ?? 0;
  const scale = item.scale ?? 1;
  return (
    <svg
      class="snap-glyph"
      viewBox="0 0 100 100"
      width={size}
      height={size}
      role="img"
      aria-label={fill(text.item, { tint: text.tints[item.tint], shape: text.shapes[item.shape] })}
      data-shape={item.shape}
      data-tint={item.tint}
    >
      <g transform={`rotate(${tilt} 50 50) translate(50 50) scale(${scale}) translate(-50 -50)`}>
        {body(item.shape, TINT_COLOUR[item.tint])}
      </g>
    </svg>
  );
}
