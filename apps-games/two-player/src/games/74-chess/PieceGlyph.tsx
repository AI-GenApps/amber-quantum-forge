import { PAWN } from "@web-games/chess-core";
import type { Seat } from "@web-games/two-player-core";
import { PIECE_SHAPES } from "./pieces/shapes";

/** Piece paint per seat: coral for Red, blue for Blue, each with a dark outline for the squares. */
const PIECE_PAINT: Readonly<Record<Seat, { fill: string; stroke: string; accent: string }>> = {
  p1: { fill: "#ff6b57", stroke: "#4a160d", accent: "#ffd0c6" },
  p2: { fill: "#4f9dff", stroke: "#0c2b55", accent: "#cfe4ff" },
};

export interface PieceGlyphProps {
  /** Piece type in chess-core numbering: 1 pawn to 6 king. */
  type: number;
  seat: Seat;
  /** Top-left of the square's tile. */
  x: number;
  y: number;
  /** Side of the square. */
  square: number;
  opacity?: number;
  className?: string;
  data?: Record<string, string>;
}

/** One piece from the code-drawn set (adapted by copy from the chess app), at a tile. */
export function PieceGlyph({
  type,
  seat,
  x,
  y,
  square,
  opacity = 1,
  className = "",
  data = {},
}: PieceGlyphProps) {
  const shape = PIECE_SHAPES[type] ?? PIECE_SHAPES[PAWN];
  if (shape === undefined) return null;
  const paint = PIECE_PAINT[seat];
  return (
    <g
      class="chs-piece"
      data-owner={seat}
      transform={`translate(${x} ${y}) scale(${square / 100})`}
      opacity={opacity}
      pointer-events="none"
      {...data}
    >
      {/* The animation sits on an inner group: a CSS transform on the outer one would drop its placement. */}
      <g class={className === "" ? undefined : className}>
        {shape.body.map((d) => (
          <path
            key={d}
            d={d}
            fill={paint.fill}
            stroke={paint.stroke}
            stroke-width={4.4}
            stroke-linejoin="round"
          />
        ))}
        {shape.detail.map((d) => (
          <path
            key={d}
            d={d}
            fill="none"
            stroke={paint.stroke}
            stroke-width={2.4}
            stroke-linecap="round"
          />
        ))}
        {shape.dots.map(([cx, cy, r]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill={paint.stroke} />
        ))}
      </g>
    </g>
  );
}

/** A piece alone in a 100 by 100 box, for trays and the promotion chooser. */
export function PieceIcon({ type, seat }: { type: number; seat: Seat }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <PieceGlyph type={type} seat={seat} x={0} y={0} square={100} />
    </svg>
  );
}
