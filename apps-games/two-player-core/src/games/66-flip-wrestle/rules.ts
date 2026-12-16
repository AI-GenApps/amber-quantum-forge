import { otherSeat, type PerSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import {
  CLASH_LEAN,
  CLASH_SLIDE,
  CLASH_TICKS,
  DECAY,
  DT,
  FALL_LEAN,
  GUARD_TICKS,
  HEAD_LEAN,
  HOP_DIST,
  HOP_TICKS,
  MAT_W,
  MIN_GAP,
  RECOIL_LEAN,
  RECOVER_TICKS,
  SHOVE_GAP,
  SHOVE_LEAN,
  SHOVE_SLIDE,
  SHRINK_RATE,
  START_X,
  WIND_LEVELS,
  WIND_RATES,
} from "./constants";
import type { FlipAction, FlipState, FlipView, Wind, Wrestler, WrestlerView } from "./types";

const standing = (seat: Seat): Wrestler => ({
  x: START_X[seat],
  lean: 0,
  hop: 0,
  recover: 0,
  pending: 0,
  contact: false,
  down: null,
});

/** The wind of the round is drawn from the seed: none, light or strong, blowing either way. */
export const initFlip = (context: InitContext): FlipState => {
  const level = context.rng.pick(WIND_LEVELS);
  const dir = context.rng.chance(0.5) ? 1 : -1;
  return {
    tick: 0,
    wrestlers: { p1: standing("p1"), p2: standing("p2") },
    wind: { level, dir: level === "none" ? 1 : dir },
    result: null,
  };
};

/** True when the seat is on the mat and past its recovery: a tap starts a hop. */
export const isFree = (wrestler: Wrestler): boolean =>
  wrestler.down === null && wrestler.hop === 0 && wrestler.recover === 0;

export const isLegalAction = (state: FlipState, seat: Seat, action: FlipAction): boolean => {
  if (state.result !== null || (seat !== "p1" && seat !== "p2")) return false;
  if (typeof action !== "object" || action === null || action.type !== "hop") return false;
  if (action.seat !== undefined && action.seat !== seat) return false;
  return isFree(state.wrestlers[seat]);
};

export const applyAction = (state: FlipState, seat: Seat, action: FlipAction): FlipState => {
  if (!isLegalAction(state, seat, action)) {
    throw new Error(`flip wrestle: ${seat} cannot hop now`);
  }
  return {
    ...state,
    wrestlers: { ...state.wrestlers, [seat]: { ...state.wrestlers[seat], hop: HOP_TICKS } },
  };
};

/** The mat as it is now: whole for 25 s, then 2 units a second shorter at each end. */
export const matAt = (tick: number): { left: number; right: number } => {
  const shrink = Math.max(0, tick - GUARD_TICKS) * DT * SHRINK_RATE;
  return { left: shrink, right: MAT_W - shrink };
};

/** The direction a seat leans back: away from its rival (seat 1 stands on the left, so back is toward smaller x). */
const backward = (seat: Seat): number => (seat === "p1" ? -1 : 1);

const towardZero = (lean: number, by: number): number =>
  Math.abs(lean) <= by ? 0 : lean - Math.sign(lean) * by;

/** Wind adds lean, then a wrestler on the mat settles toward upright. */
const balance = (seat: Seat, w: Wrestler, wind: Wind): Wrestler => {
  const push = WIND_RATES[wind.level] * DT * wind.dir * backward(seat);
  const windy = w.lean + push;
  return { ...w, lean: w.hop > 0 ? windy : towardZero(windy, DECAY * DT) };
};

/** Both hoppers move at once, each toward the other, never closing past the minimum gap. */
const hopMoves = (wrestlers: PerSeat<Wrestler>): PerSeat<Wrestler> => {
  const gap = wrestlers.p2.x - wrestlers.p1.x;
  const step = HOP_DIST / HOP_TICKS;
  const room = Math.max(0, gap - MIN_GAP);
  const hopping = [wrestlers.p1.hop > 0, wrestlers.p2.hop > 0];
  const share = room / Math.max(1, hopping.filter(Boolean).length);
  const move = Math.min(step, share);
  return {
    p1: wrestlers.p1.hop > 0 ? { ...wrestlers.p1, x: wrestlers.p1.x + move } : wrestlers.p1,
    p2: wrestlers.p2.hop > 0 ? { ...wrestlers.p2, x: wrestlers.p2.x - move } : wrestlers.p2,
  };
};

/** A hop ends: recovery starts, and a hopper that landed upright waits briefly for a clash to be ruled out. */
const land = (w: Wrestler, gap: number): Wrestler => {
  const base = { ...w, hop: 0, recover: RECOVER_TICKS };
  if (Math.abs(w.lean) >= HEAD_LEAN) return { ...base, down: "head" };
  // one more than the clash span: the landing step itself counts down once
  return { ...base, pending: CLASH_TICKS + 1, contact: gap <= SHOVE_GAP };
};

const advanceHop = (w: Wrestler, gap: number): Wrestler => {
  if (w.hop === 0) return { ...w, recover: Math.max(0, w.recover - 1) };
  return w.hop === 1 ? land(w, gap) : { ...w, hop: w.hop - 1 };
};

const slide = (seat: Seat, w: Wrestler, units: number): Wrestler => ({
  ...w,
  x: w.x + backward(seat) * units,
});

/** Two landings within 0.15 s clash; a landing alone shoves the rival once its 0.15 s have passed. */
const settleContacts = (wrestlers: PerSeat<Wrestler>): PerSeat<Wrestler> => {
  const { p1, p2 } = wrestlers;
  if (p1.pending > 0 && p2.pending > 0 && p1.contact && p2.contact) {
    const clash = (seat: Seat, w: Wrestler): Wrestler =>
      slide(seat, { ...w, lean: w.lean + CLASH_LEAN, pending: 0, contact: false }, CLASH_SLIDE);
    return { p1: clash("p1", p1), p2: clash("p2", p2) };
  }
  let next = wrestlers;
  for (const seat of ["p1", "p2"] as const) {
    const w = next[seat];
    if (w.pending === 0) continue;
    if (w.pending > 1) {
      next = { ...next, [seat]: { ...w, pending: w.pending - 1 } };
      continue;
    }
    const rival = otherSeat(seat);
    const shover = { ...w, pending: 0, contact: false };
    if (!w.contact) {
      next = { ...next, [seat]: shover };
      continue;
    }
    next = {
      ...next,
      [seat]: { ...shover, lean: shover.lean + RECOIL_LEAN },
      [rival]: slide(rival, { ...next[rival], lean: next[rival].lean + SHOVE_LEAN }, SHOVE_SLIDE),
    };
  }
  return next;
};

const downOf = (w: Wrestler, tick: number): Wrestler["down"] => {
  if (w.down !== null) return w.down;
  if (Math.abs(w.lean) > FALL_LEAN) return "fall";
  const mat = matAt(tick);
  return w.x < mat.left || w.x > mat.right ? "drop" : null;
};

const decide = (wrestlers: PerSeat<Wrestler>): FlipState["result"] => {
  const one = wrestlers.p1.down !== null;
  const two = wrestlers.p2.down !== null;
  if (one && two) return "draw";
  if (one) return "p2";
  return two ? "p1" : null;
};

/** One fixed step: the wind and balance, the hops, landings and shoves, then falls and drops decide the round. */
export const stepFlip = (state: FlipState): FlipState => {
  if (state.result !== null) return state;
  const tick = state.tick + 1;
  const balanced = {
    p1: balance("p1", state.wrestlers.p1, state.wind),
    p2: balance("p2", state.wrestlers.p2, state.wind),
  };
  const moved = hopMoves(balanced);
  const gap = moved.p2.x - moved.p1.x;
  const landed = { p1: advanceHop(moved.p1, gap), p2: advanceHop(moved.p2, gap) };
  const settled = settleContacts(landed);
  const wrestlers = {
    p1: { ...settled.p1, down: downOf(settled.p1, tick) },
    p2: { ...settled.p2, down: downOf(settled.p2, tick) },
  };
  return { ...state, tick, wrestlers, result: decide(wrestlers) };
};

export const outcomeOf = (state: FlipState): RoundOutcome | null =>
  state.result === null ? null : { winner: state.result };

const wrestlerView = (viewer: Seat, w: Wrestler): WrestlerView => ({
  x: viewer === "p1" ? w.x : MAT_W - w.x,
  lean: w.lean,
  hop: w.hop,
  recover: w.recover,
  down: w.down,
  free: isFree(w),
});

export const viewOf = (state: FlipState, seat: Seat): FlipView => {
  const mat = matAt(state.tick);
  const wind: Wind =
    seat === "p1" ? state.wind : { level: state.wind.level, dir: state.wind.dir === 1 ? -1 : 1 };
  return {
    you: seat,
    tick: state.tick,
    me: wrestlerView(seat, state.wrestlers[seat]),
    rival: wrestlerView(seat, state.wrestlers[otherSeat(seat)]),
    wind,
    windRate: WIND_RATES[state.wind.level],
    mat: seat === "p1" ? mat : { left: MAT_W - mat.right, right: MAT_W - mat.left },
    result: state.result,
  };
};
