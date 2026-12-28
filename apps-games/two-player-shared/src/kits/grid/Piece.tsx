import { PALETTE } from "../../theme";

/** Shapes a grid game can put on a cell. All are drawn in a 100 by 100 cell box. */
export const PIECE_SHAPES = ["disc", "ring", "cross", "diamond", "square", "hex"] as const;
export type PieceShape = (typeof PIECE_SHAPES)[number];

/** Seat colours (coral for seat 1, teal for seat 2) or a neutral paper tone. */
export type PieceTone = "p1" | "p2" | "neutral";

export const PIECE_COLOURS: Readonly<Record<PieceTone, string>> = {
  p1: PALETTE.coral,
  p2: PALETTE.teal,
  neutral: PALETTE.paper,
};

export interface PieceProps {
  shape: PieceShape;
  tone: PieceTone;
  /** Fraction of the cell the piece fills, 0 to 1. Default 0.7. */
  size?: number;
}

const HEX = "50,12 83,31 83,69 50,88 17,69 17,31";
const DIAMOND = "50,10 90,50 50,90 10,50";

/** One piece, drawn as SVG children for use inside a `GridBoard` cell. */
export function Piece({ shape, tone, size = 0.7 }: PieceProps) {
  const colour = PIECE_COLOURS[tone];
  const half = 50 * size;
  const common = { class: `grid-piece grid-piece--${shape} grid-piece--${tone}` } as const;
  switch (shape) {
    case "disc":
      return <circle {...common} cx={50} cy={50} r={half} fill={colour} />;
    case "ring":
      return (
        <circle
          {...common}
          cx={50}
          cy={50}
          r={half * 0.82}
          fill="none"
          stroke={colour}
          stroke-width={half * 0.34}
        />
      );
    case "cross":
      return (
        <path
          {...common}
          d={`M${50 - half} ${50 - half}L${50 + half} ${50 + half}M${50 + half} ${50 - half}L${50 - half} ${50 + half}`}
          fill="none"
          stroke={colour}
          stroke-width={half * 0.34}
          stroke-linecap="round"
        />
      );
    case "square":
      return (
        <rect
          {...common}
          x={50 - half}
          y={50 - half}
          width={half * 2}
          height={half * 2}
          rx={half * 0.22}
          fill={colour}
        />
      );
    case "diamond":
      return (
        <polygon
          {...common}
          points={DIAMOND}
          fill={colour}
          transform={`translate(50 50) scale(${size / 0.8}) translate(-50 -50)`}
        />
      );
    case "hex":
      return (
        <polygon
          {...common}
          points={HEX}
          fill={colour}
          transform={`translate(50 50) scale(${size / 0.76}) translate(-50 -50)`}
        />
      );
  }
}
