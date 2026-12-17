import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import {
  BALL_COUNT,
  BLACK_ID,
  HEAD_SPOT,
  RACK_APEX,
  RACK_GAP,
  TABLE_H,
  TABLE_W,
} from "./constants";
import { turnPoint } from "./frame";
import type { Ball, PoolState } from "./types";

const ROWS = 5;

/** A seeded Fisher-Yates shuffle of the 14 group ids. */
const shuffled = (rng: Rng): number[] => {
  const ids = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
  for (let i = ids.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng.next() * (i + 1));
    [ids[i], ids[j]] = [ids[j] as number, ids[i] as number];
  }
  return ids;
};

/**
 * The rack and the cue ball for the seat that breaks, in the world frame. The rack is a triangle
 * with its apex at (50, 60) pointing toward the top, the black ball in the middle of the third row
 * and the other 14 in a seeded shuffle. When seat 2 breaks the whole layout is turned half a turn,
 * so the rack is always on the breaker's far side.
 */
export const initialBalls = (rng: Rng, breaker: Seat): Ball[] => {
  const order = shuffled(rng);
  const rack: Ball[] = [];
  let taken = 0;
  for (let row = 0; row < ROWS; row += 1) {
    for (let k = 0; k <= row; k += 1) {
      const middle = row === 2 && k === 1;
      const id = middle ? BLACK_ID : (order[taken++] as number);
      rack.push({
        id,
        x: RACK_APEX.x + (k - row / 2) * RACK_GAP,
        y: RACK_APEX.y + row * RACK_GAP * (Math.sqrt(3) / 2),
        vx: 0,
        vy: 0,
        potted: false,
      });
    }
  }
  const cue: Ball = { id: 0, ...HEAD_SPOT, vx: 0, vy: 0, potted: false };
  const all = [cue, ...rack].sort((a, b) => a.id - b.id);
  if (all.length !== BALL_COUNT) throw new Error("pool 8: the rack must hold 16 balls");
  return breaker === "p1"
    ? all
    : all.map((ball) => ({ ...ball, x: TABLE_W - ball.x, y: TABLE_H - ball.y }));
};

/** Where a cue ball in hand first appears for `seat`: its head spot in the world frame. */
export const headSpotFor = (seat: Seat): { x: number; y: number } => turnPoint(seat, HEAD_SPOT);

export const freshShot = (ownBefore: number): PoolState["shot"] => ({
  firstContact: null,
  cushion: false,
  potted: [],
  ownBefore,
});
