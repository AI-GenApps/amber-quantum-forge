import { otherSeat, type Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import { CENTER_X, START_Y, WORLD_HEIGHT } from "./constants";
import { deckAt } from "./deck";
import { fromWorld, toWorld, vectorFromWorld, vectorToWorld } from "./frame";
import { stepState } from "./sim";
import type { BumperAction, BumperState, BumperView, Cart, CartView } from "./types";

export { stepState };

const startCart = (seat: Seat): Cart => {
  const home = toWorld(seat, { x: CENTER_X, y: WORLD_HEIGHT - START_Y });
  return { ...home, vx: 0, vy: 0, sx: 0, sy: 0, stun: 0, fell: null };
};

export const createState = (): BumperState => ({
  tick: 0,
  carts: { p1: startCart("p1"), p2: startCart("p2") },
  verdict: null,
  endsAt: null,
  events: [],
});

const finished = (state: BumperState): boolean =>
  state.endsAt !== null && state.tick >= state.endsAt;

export const isLegal = (state: BumperState, seat: Seat, action: BumperAction): boolean => {
  if (finished(state) || (seat !== "p1" && seat !== "p2")) return false;
  if (action?.type === "release") return true;
  return action?.type === "steer" && Number.isFinite(action.x) && Number.isFinite(action.y);
};

/** The stick, each axis clamped to -1..1 and the length to 1. */
export const clampStick = (x: number, y: number): { x: number; y: number } => {
  const cx = Math.min(1, Math.max(-1, x));
  const cy = Math.min(1, Math.max(-1, y));
  const length = Math.hypot(cx, cy);
  return length > 1 ? { x: cx / length, y: cy / length } : { x: cx, y: cy };
};

/** A steer sets the stick (own frame, turned into the world here); a release zeroes the target velocity. */
export const applyInput = (state: BumperState, seat: Seat, action: BumperAction): BumperState => {
  if (!isLegal(state, seat, action)) {
    throw new Error(`104-bumper-arena: ${seat} sent an input the rules refuse`);
  }
  const stick =
    action.type === "release"
      ? { x: 0, y: 0 }
      : vectorToWorld(seat, clampStick(action.x, action.y));
  const cart = state.carts[seat];
  if (cart.fell !== null) return state;
  return { ...state, carts: { ...state.carts, [seat]: { ...cart, sx: stick.x, sy: stick.y } } };
};

export const outcome = (state: BumperState): RoundOutcome | null =>
  !finished(state) || state.verdict === null ? null : { winner: state.verdict };

const cartView = (seat: Seat, cart: Cart): CartView => {
  const at = fromWorld(seat, cart);
  const v = vectorFromWorld(seat, { x: cart.vx, y: cart.vy });
  return { x: at.x, y: at.y, vx: v.x, vy: v.y, stun: cart.stun, fallen: cart.fell !== null };
};

export const view = (state: BumperState, seat: Seat): BumperView => ({
  you: seat,
  tick: state.tick,
  time: state.tick / 60,
  own: cartView(seat, state.carts[seat]),
  rival: cartView(seat, state.carts[otherSeat(seat)]),
  deck: deckAt(state.tick),
  ended: finished(state),
  events: state.events,
});
