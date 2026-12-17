import { PLATFORM_TOP } from "./constants";
import { HULLS } from "./hulls";
import type { HullId, Piece, Vec } from "./types";

/** A circle is drawn as this many corners when an outline is needed (the bot's landing maths). */
const CIRCLE_CORNERS = 16;

/** The outline of a hull at a pose, counter-clockwise; a circle becomes a 16-sided polygon. */
export const outlineOf = (hull: HullId, x: number, y: number, angle: number): readonly Vec[] => {
  const shape = HULLS[hull];
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const local: readonly Vec[] =
    shape.radius > 0
      ? Array.from({ length: CIRCLE_CORNERS }, (_, k) => ({
          x: shape.radius * Math.cos((k * 2 * Math.PI) / CIRCLE_CORNERS),
          y: shape.radius * Math.sin((k * 2 * Math.PI) / CIRCLE_CORNERS),
        }))
      : shape.verts;
  return local.map((p) => ({ x: x + p.x * cos - p.y * sin, y: y + p.x * sin + p.y * cos }));
};

export const pieceOutline = (piece: Piece): readonly Vec[] =>
  outlineOf(piece.hull, piece.x, piece.y, piece.angle);

/** The y of the highest point of the tower; the platform top while it is empty. */
export const towerTop = (pieces: readonly Piece[]): number => {
  let top = PLATFORM_TOP;
  for (const piece of pieces) {
    for (const p of pieceOutline(piece)) top = Math.min(top, p.y);
  }
  return top;
};
