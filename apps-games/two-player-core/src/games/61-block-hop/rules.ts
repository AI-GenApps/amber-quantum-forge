import type { Rng } from "@web-games/kit";
import type { PerSeat, Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import type { DropAction, HopState, HopView, LandKind, Pad, PadView } from "./types";

/** A round is 30 s. */
export const ROUND_TICKS = 1800;
export const START_WIDTH = 120;
/** The block slides over half this range either side of the centre (300 pt in all). */
export const HALF_RANGE = 150;
/** Offset within which a drop is perfect. */
export const PERFECT_OFFSET = 6;
/** The overlap a trimmed block needs to stay on the tower. */
export const MIN_OVERLAP = 24;
export const PERFECT_POINTS = 3;
export const TRIM_POINTS = 1;
export const MISS_POINTS = 1;
/** The hop beat after a landing (0.5 s) and the stun after a miss (0.6 s). */
export const HOP_TICKS = 30;
export const STUN_TICKS = 36;
export const START_SPEED = 140;
export const MAX_SPEED = 320;
const SPEED_RISE = 1.06;

/** Slide speed in pt per second: +6% per block landed, capped. */
export const speedFor = (landed: number): number =>
  Math.min(MAX_SPEED, START_SPEED * SPEED_RISE ** landed);

const freshPad = (x: number, dir: -1 | 1): Pad => ({
  x,
  dir,
  w: START_WIDTH,
  topX: 0,
  height: 0,
  landed: 0,
  drops: 0,
  bounces: 0,
  points: 0,
  busyUntil: 0,
  last: null,
});

/** Both seats start with the block on the same side and moving the same way. */
export const initHop = (rng: Rng): HopState => {
  const x = Math.round(rng.float(-HALF_RANGE, HALF_RANGE));
  const dir = rng.chance(0.5) ? 1 : -1;
  return { tick: 0, pads: { p1: freshPad(x, dir), p2: freshPad(x, dir) }, result: null };
};

const isDrop = (action: unknown): action is DropAction =>
  typeof action === "object" && action !== null && (action as DropAction).type === "drop";

export const isLegalDrop = (state: HopState, seat: Seat, action: DropAction): boolean =>
  isDrop(action) && state.result === null && state.tick >= state.pads[seat].busyUntil;

/** The pad after a drop: perfect, trimmed or missed. */
const land = (pad: Pad, tick: number): Pad => {
  const offset = Math.abs(pad.x - pad.topX);
  const common = { drops: pad.drops + 1 };
  if (offset <= PERFECT_OFFSET) return landed(pad, "perfect", tick, common, pad.w, pad.topX);
  const overlap = pad.w - offset;
  if (overlap >= MIN_OVERLAP) {
    return landed(pad, "trim", tick, common, overlap, (pad.x + pad.topX) / 2);
  }
  return {
    ...pad,
    ...common,
    w: START_WIDTH,
    topX: 0,
    height: 0,
    points: Math.max(0, pad.points - MISS_POINTS),
    busyUntil: tick + STUN_TICKS,
    last: { kind: "miss", at: tick },
  };
};

const landed = (
  pad: Pad,
  kind: LandKind,
  tick: number,
  common: { drops: number },
  w: number,
  topX: number,
): Pad => ({
  ...pad,
  ...common,
  w,
  topX,
  height: pad.height + 1,
  landed: pad.landed + 1,
  points: pad.points + (kind === "perfect" ? PERFECT_POINTS : TRIM_POINTS),
  busyUntil: tick + HOP_TICKS,
  last: { kind, at: tick },
});

export const applyDrop = (state: HopState, seat: Seat, action: DropAction): HopState => {
  if (!isLegalDrop(state, seat, action)) throw new Error(`block hop: ${seat} cannot drop now`);
  return { ...state, pads: { ...state.pads, [seat]: land(state.pads[seat], state.tick) } };
};

/** The block slides as a triangle wave: it turns round at the ends of the range. */
const slide = (pad: Pad): Pad => {
  const x = pad.x + (pad.dir * speedFor(pad.landed)) / 60;
  if (x > HALF_RANGE) return { ...pad, x: 2 * HALF_RANGE - x, dir: -1, bounces: pad.bounces + 1 };
  if (x < -HALF_RANGE) return { ...pad, x: -2 * HALF_RANGE - x, dir: 1, bounces: pad.bounces + 1 };
  return { ...pad, x };
};

const resultOf = (pads: PerSeat<Pad>): HopState["result"] =>
  pads.p1.points === pads.p2.points ? "draw" : pads.p1.points > pads.p2.points ? "p1" : "p2";

export const stepHop = (state: HopState): HopState => {
  if (state.result !== null) return state;
  const tick = state.tick + 1;
  const pads = { p1: slide(state.pads.p1), p2: slide(state.pads.p2) };
  return { tick, pads, result: tick >= ROUND_TICKS ? resultOf(pads) : null };
};

export const outcomeOf = (state: HopState): RoundOutcome | null =>
  state.result === null ? null : { winner: state.result };

export const scoreOf = (state: HopState): PerSeat<number> => ({
  p1: state.pads.p1.points,
  p2: state.pads.p2.points,
});

const padView = (state: HopState, seat: Seat): PadView => {
  const pad = state.pads[seat];
  return {
    ...pad,
    speed: speedFor(pad.landed),
    ready: state.result === null && state.tick >= pad.busyUntil,
  };
};

export const viewOf = (state: HopState, seat: Seat): HopView => ({
  you: seat,
  tick: state.tick,
  left: Math.max(0, ROUND_TICKS - state.tick),
  pads: { p1: padView(state, "p1"), p2: padView(state, "p2") },
  result: state.result,
});

export const legalDrops = (state: HopState, seat: Seat): DropAction[] =>
  isLegalDrop(state, seat, { type: "drop" }) ? [{ type: "drop" }] : [];
