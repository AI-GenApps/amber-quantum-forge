import { type Piece, pieceColor, pieceType, WHITE } from "@web-games/chess-core";
import { pieceCode } from "../../a11y/labels";
import type { PieceSetPaint } from "../themes";
import { ROYALE_SHAPES } from "./royale";
import { PIECE_SHAPES } from "./shapes";

export interface PieceGlyphProps {
  readonly piece: Piece;
  readonly paint: PieceSetPaint;
  readonly x: number;
  readonly y: number;
  readonly dim?: boolean;
  readonly ghost?: boolean;
  readonly thick: boolean;
  /** Turn the piece half a turn about its square (Black's pieces, face to face). */
  readonly rotated?: boolean;
}

export function PieceGlyph({
  piece,
  paint,
  x,
  y,
  dim = false,
  ghost = false,
  thick,
  rotated = false,
}: PieceGlyphProps) {
  const shape = (paint.shapes === "royale" ? ROYALE_SHAPES : PIECE_SHAPES)[pieceType(piece)];
  if (shape === undefined) return null;
  const side = pieceColor(piece) === WHITE ? paint.white : paint.black;
  const width = thick ? 4.4 : 3;
  const code = pieceCode(piece);
  const identity = ghost ? { "data-ghost": code } : { "data-piece": code };
  return (
    <g
      class={`${ghost ? "ch-piece ch-piece--ghost" : "ch-piece"}${rotated ? " ch-piece--rotated" : ""}`}
      {...identity}
      data-rotated={rotated ? "true" : "false"}
      transform={`translate(${x} ${y})${rotated ? " rotate(180 50 50)" : ""}`}
      opacity={dim ? 0.3 : 1}
      pointer-events="none"
    >
      {shape.body.map((d) => (
        <path
          key={d}
          d={d}
          fill={side.fill}
          fill-opacity={side.opacity}
          stroke={side.stroke}
          stroke-width={width}
          stroke-linejoin="round"
        />
      ))}
      {(shape.accent ?? []).map((d) => (
        <path
          key={d}
          d={d}
          fill={side.accent ?? side.stroke}
          stroke={side.stroke}
          stroke-width={width * 0.4}
          stroke-linejoin="round"
        />
      ))}
      {shape.detail.map((d) => (
        <path
          key={d}
          d={d}
          fill="none"
          stroke={side.stroke}
          stroke-width={width * 0.55}
          stroke-linecap="round"
        />
      ))}
      {shape.dots.map(([cx, cy, r]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill={side.stroke} />
      ))}
    </g>
  );
}
