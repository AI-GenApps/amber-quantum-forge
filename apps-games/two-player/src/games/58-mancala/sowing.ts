import type { PerSeat, Seat } from "@web-games/two-player-core";
import {
  type MancalaMove,
  type MancalaView,
  PITS,
} from "@web-games/two-player-core/games/58-mancala";

/** Stones per pit and per store: what the board shows at one instant. */
export interface Snapshot {
  readonly pits: PerSeat<readonly number[]>;
  readonly stores: PerSeat<number>;
}

/** One step of the sowing animation. */
export interface Frame extends Snapshot {
  /** The pit that was lifted, while the stones are travelling. */
  readonly hot: { readonly seat: Seat; readonly pit: number } | null;
  /** Ring position the last stone dropped into, while travelling. */
  readonly ring: number | null;
  /** True until the last frame of the move. */
  readonly moving: boolean;
  /** The move this frame belongs to, so a stale frame is never taken for the current board. */
  readonly of: MancalaMove | null;
}

export const snapshotOf = (view: Pick<MancalaView, "pits" | "stores">): Snapshot => ({
  pits: { p1: [...view.pits.p1], p2: [...view.pits.p2] },
  stores: { ...view.stores },
});

export const settled = (view: MancalaView): Frame => ({
  ...snapshotOf(view),
  hot: null,
  ring: null,
  moving: false,
  of: view.last,
});

const other = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

/**
 * The frames of one move, from the board before it to the true board after it: the pit is lifted,
 * one stone drops per frame along the move's path, then the board settles on the real result
 * (which includes a capture or the sweep of a finished round). The last frame is the truth.
 */
export const sowFrames = (
  before: Snapshot,
  move: MancalaMove,
  after: Snapshot,
): readonly Frame[] => {
  const pits = { p1: [...before.pits.p1], p2: [...before.pits.p2] };
  const stores = { ...before.stores };
  const rival = other(move.seat);
  const hot = { seat: move.seat, pit: move.pit };
  const frame = (ring: number | null): Frame => ({
    pits: { p1: [...pits.p1], p2: [...pits.p2] },
    stores: { ...stores },
    hot,
    ring,
    moving: true,
    of: move,
  });
  pits[move.seat][move.pit] = 0;
  const frames: Frame[] = [frame(null)];
  for (const ring of move.path) {
    if (ring < PITS) pits[move.seat][ring] = (pits[move.seat][ring] ?? 0) + 1;
    else if (ring === PITS) stores[move.seat] += 1;
    else pits[rival][ring - PITS - 1] = (pits[rival][ring - PITS - 1] ?? 0) + 1;
    frames.push(frame(ring));
  }
  frames.push({ ...snapshotOf(after), hot: null, ring: null, moving: false, of: move });
  return frames;
};

/** Longest a whole sowing may take, and the pause per stone when it is short. */
export const SOWING_CAP_MS = 1500;
export const STONE_MS = 110;

export const stepDelay = (frames: number): number =>
  Math.max(30, Math.min(STONE_MS, Math.floor(SOWING_CAP_MS / Math.max(1, frames))));
