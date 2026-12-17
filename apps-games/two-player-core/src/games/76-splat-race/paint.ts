import type { PerSeat, Seat } from "../../match/seats";
import { BOARD_H, BOARD_W, BRUSH_RADIUS, COLOURS, type Point, type SplatState } from "./types";

const R2 = BRUSH_RADIUS * BRUSH_RADIUS;

/** Whether the brush centred on `at` reaches the centre of cell (cx, cy). */
const reaches = (at: Point, cx: number, cy: number): boolean => {
  const dx = cx + 0.5 - at.x;
  const dy = cy + 0.5 - at.y;
  return dx * dx + dy * dy <= R2;
};

export interface Painted {
  readonly board: Uint8Array;
  readonly stamp: Uint16Array;
  readonly cells: PerSeat<number>;
}

/**
 * Paints one step: every cell the brush reaches takes the seat's colour, overwriting the rival's
 * paint. A cell both brushes reach on the same step is left as it is, so neither seat gains from
 * the order the seats are handled in. The arrays are copied only when something changes.
 */
export const paint = (
  state: Pick<SplatState, "board" | "stamp" | "cells">,
  rollers: PerSeat<Point>,
  tick: number,
): Painted => {
  let board = state.board;
  let stamp = state.stamp;
  const cells = { ...state.cells };
  for (const seat of ["p1", "p2"] as const) {
    const rival: Seat = seat === "p1" ? "p2" : "p1";
    const at = rollers[seat];
    const code = COLOURS[seat];
    const x0 = Math.max(0, Math.floor(at.x - BRUSH_RADIUS));
    const x1 = Math.min(BOARD_W - 1, Math.ceil(at.x + BRUSH_RADIUS));
    const y0 = Math.max(0, Math.floor(at.y - BRUSH_RADIUS));
    const y1 = Math.min(BOARD_H - 1, Math.ceil(at.y + BRUSH_RADIUS));
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const index = y * BOARD_W + x;
        if (!reaches(at, x, y) || reaches(rollers[rival], x, y)) continue;
        const was = board[index] ?? 0;
        if (was === code) continue;
        if (board === state.board) {
          board = board.slice();
          stamp = stamp.slice();
        }
        board[index] = code;
        stamp[index] = tick;
        cells[seat] += 1;
        if (was !== 0) cells[rival] -= 1;
      }
    }
  }
  return { board, stamp, cells };
};
