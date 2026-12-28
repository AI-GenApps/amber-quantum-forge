import type { Glyph } from "./spec";

const WIDTH = 48;
const HEIGHT = 18;
/** Pip positions of a mini die in a 3 by 3 grid. */
const PIPS: Readonly<Record<number, readonly (readonly [number, number])[]>> = {
  1: [[1, 1]],
  2: [
    [0, 0],
    [2, 2],
  ],
  3: [
    [0, 0],
    [1, 1],
    [2, 2],
  ],
  4: [
    [0, 0],
    [2, 0],
    [0, 2],
    [2, 2],
  ],
  5: [
    [0, 0],
    [2, 0],
    [1, 1],
    [0, 2],
    [2, 2],
  ],
  6: [
    [0, 0],
    [2, 0],
    [0, 1],
    [2, 1],
    [0, 2],
    [2, 2],
  ],
};

const starPoints = (cx: number, cy: number, outer: number): string => {
  const inner = outer * 0.45;
  return Array.from({ length: 10 }, (_, i) => {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = (Math.PI * i) / 5 - Math.PI / 2;
    return `${(cx + radius * Math.cos(angle)).toFixed(1)},${(cy + radius * Math.sin(angle)).toFixed(1)}`;
  }).join(" ");
};

interface Cell {
  glyph: Glyph;
  step: number;
  cx: number;
  size: number;
  index: number;
  count: number;
}

const draw = ({ glyph, step, cx, size, index, count }: Cell) => {
  const cy = HEIGHT / 2;
  const half = size / 2;
  switch (glyph.kind) {
    case "die": {
      const box = 15;
      const pips = PIPS[glyph.pips] ?? [];
      return (
        <g>
          <rect
            x={cx - box / 2}
            y={cy - box / 2}
            width={box}
            height={box}
            rx={3.5}
            fill="none"
            stroke="currentColor"
            stroke-width={1.6}
          />
          {pips.map(([col, row]) => (
            <circle
              key={`${col}${row}`}
              cx={cx - 4 + col * 4}
              cy={cy - 4 + row * 4}
              r={1.4}
              fill="currentColor"
            />
          ))}
        </g>
      );
    }
    case "dot":
      return <circle cx={cx} cy={cy} r={half - 0.5} fill="currentColor" />;
    case "circle":
      return (
        <circle cx={cx} cy={cy} r={half - 0.8} fill="none" stroke="currentColor" stroke-width={2} />
      );
    case "ring":
      return (
        <rect
          x={cx - half + 0.8}
          y={cy - half + 0.8}
          width={size - 1.6}
          height={size - 1.6}
          rx={2}
          fill="none"
          stroke="currentColor"
          stroke-width={1.8}
        />
      );
    case "square":
      return (
        <rect x={cx - half + 0.5} y={cy - half + 0.5} width={size - 1} height={size - 1} rx={1.5} />
      );
    case "diamond":
      return (
        <polygon
          points={`${cx},${cy - half} ${cx + half},${cy} ${cx},${cy + half} ${cx - half},${cy}`}
        />
      );
    case "triangle":
      return (
        <polygon
          points={`${cx},${cy - half} ${cx + half},${cy + half} ${cx - half},${cy + half}`}
        />
      );
    case "star":
      return <polygon points={starPoints(cx, cy, Math.min(half + 2, Math.max(step / 2, half)))} />;
    case "bar": {
      const tall = 5 + ((index + 1) / count) * 9;
      return (
        <rect x={cx - half + 0.5} y={HEIGHT - 2 - tall} width={size - 1} height={tall} rx={1.5} />
      );
    }
    case "wild":
      return (
        <g>
          <circle cx={cx} cy={cy} r={7} fill="none" stroke="currentColor" stroke-width={1.8} />
          <path
            d={`M${cx - 2.4} ${cy - 2} C${cx - 2.4} ${cy - 5} ${cx + 2.6} ${cy - 5} ${cx + 2.4} ${cy - 1.6} C${cx + 2.2} ${cy} ${cx} ${cy} ${cx} ${cy + 2}`}
            fill="none"
            stroke="currentColor"
            stroke-width={1.6}
            stroke-linecap="round"
          />
          <circle cx={cx} cy={cy + 4.2} r={1.1} />
        </g>
      );
  }
};

export interface RowIconProps {
  glyphs: readonly Glyph[];
}

/** A row's icon: a few small shapes in a line, drawn in code in the sheet's ink colour. */
export function RowIcon({ glyphs }: RowIconProps) {
  const count = glyphs.length;
  const size = count <= 3 ? 11 : count === 4 ? 9 : 7;
  const step = count === 1 ? 0 : Math.min(13, (WIDTH - 4) / count);
  return (
    <svg
      class="ds-icon"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      width={36}
      height={13.5}
      fill="currentColor"
      aria-hidden="true"
    >
      {glyphs.map((glyph, index) => {
        const cx = WIDTH / 2 + (index - (count - 1) / 2) * step;
        return <g key={index}>{draw({ glyph, step, cx, size, index, count })}</g>;
      })}
    </svg>
  );
}
