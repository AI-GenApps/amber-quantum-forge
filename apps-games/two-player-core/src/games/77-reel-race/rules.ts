import type { Rng } from "@web-games/kit";
import type { PerSeat, Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import {
  aimAngle,
  BIG_NEED,
  CAST_SPEED,
  drift,
  hookPoint,
  idleHook,
  JELLY_RADIUS,
  LOCKOUT_TICKS,
  makePond,
  RESPAWN_TICKS,
  RETURN_SPEED,
  radiusOf,
  reachOf,
  restock,
  SMALL_NEED,
  touches,
} from "./pond";
import type { Angler, Hook, HookView, Pond, ReelState, ReelView, TapAction } from "./types";

/** First to 25 points wins; a small fish is worth 1, a big fish 2. */
export const WIN_POINTS = 25;
/** A stalled match ends after 180 s. */
export const GUARD_TICKS = 10_800;
/** Steps between two accepted taps of one seat: at most 30 taps a second. */
export const TAP_GAP = 2;
export const SWING_PERIOD = 86;

export const initReel = (rng: Rng): ReelState => {
  const base = rng.int(0x7fffffff);
  const angler: Angler = { pond: makePond(base), points: 0, lastTap: -TAP_GAP };
  return {
    tick: 0,
    base,
    swing: rng.int(SWING_PERIOD),
    seats: { p1: angler, p2: angler },
    result: null,
  };
};

const isTap = (action: unknown): action is TapAction =>
  typeof action === "object" && action !== null && (action as TapAction).type === "tap";

/** A tap counts in the aim phase (cast) and while a fish is hooked (pull), at most 30 a second. */
export const isLegalTap = (state: ReelState, seat: Seat, action: TapAction): boolean => {
  if (!isTap(action) || state.result !== null) return false;
  const angler = state.seats[seat];
  if (state.tick - angler.lastTap < TAP_GAP) return false;
  return angler.pond.hook.phase === "aim" || angler.pond.hook.phase === "reel";
};

const cast = (pond: Pond, tick: number, swing: number): Pond => ({
  ...pond,
  hook: { phase: "flying", angle: aimAngle(tick, swing), r: 0, lockUntil: 0, caught: null },
});

/** One pull: the line comes 1/n of the way home; the last pull lands the fish. */
const pull = (angler: Angler): Angler => {
  const caught = angler.pond.hook.caught;
  if (caught === null) throw new Error("reel race: pulled with no fish on the line");
  const pulls = caught.pulls + 1;
  if (pulls >= caught.need) {
    return {
      ...angler,
      points: angler.points + (caught.big ? 2 : 1),
      pond: { ...angler.pond, hook: idleHook },
    };
  }
  const hook: Hook = {
    ...angler.pond.hook,
    r: caught.from * (1 - pulls / caught.need),
    caught: { ...caught, pulls },
  };
  return { ...angler, pond: { ...angler.pond, hook } };
};

export const applyTap = (state: ReelState, seat: Seat, action: TapAction): ReelState => {
  if (!isLegalTap(state, seat, action)) throw new Error(`reel race: ${seat} cannot tap now`);
  const angler = state.seats[seat];
  const next =
    angler.pond.hook.phase === "aim"
      ? { ...angler, pond: cast(angler.pond, state.tick, state.swing) }
      : pull(angler);
  const done = next.points >= WIN_POINTS;
  return {
    ...state,
    seats: { ...state.seats, [seat]: { ...next, lastTap: state.tick } },
    result: done ? seat : null,
  };
};

/** What the hook touches at its position now: a jellyfish first, then a fish. */
const contact = (pond: Pond, x: number, y: number) => {
  if (pond.jelly.some((j) => touches(x, y, j.x, j.y, JELLY_RADIUS))) return "jelly" as const;
  return pond.fish.find((f) => touches(x, y, f.x, f.y, radiusOf(f))) ?? null;
};

const fly = (pond: Pond, tick: number): Pond => {
  const { hook } = pond;
  const r = hook.r + CAST_SPEED;
  const { x, y } = hookPoint(hook.angle, r);
  const hit = contact(pond, x, y);
  if (hit === "jelly") {
    return { ...pond, hook: { ...idleHook, phase: "locked", lockUntil: tick + LOCKOUT_TICKS } };
  }
  if (hit !== null) {
    const caught = { big: hit.big, need: hit.big ? BIG_NEED : SMALL_NEED, pulls: 0, from: r };
    return {
      ...pond,
      fish: pond.fish.filter((f) => f.id !== hit.id),
      respawns: [...pond.respawns, tick + RESPAWN_TICKS],
      hook: { ...hook, phase: "reel", r, caught },
    };
  }
  const phase = r >= reachOf(hook.angle) ? "return" : "flying";
  return { ...pond, hook: { ...hook, phase, r } };
};

const advanceHook = (pond: Pond, tick: number): Pond => {
  const { hook } = pond;
  if (hook.phase === "flying") return fly(pond, tick);
  if (hook.phase === "return") {
    const r = hook.r - RETURN_SPEED;
    return { ...pond, hook: r <= 0 ? idleHook : { ...hook, r } };
  }
  if (hook.phase === "locked" && tick >= hook.lockUntil) return { ...pond, hook: idleHook };
  return pond;
};

const stepPond = (pond: Pond, base: number, tick: number): Pond =>
  advanceHook(restock(drift(pond, tick), base, tick), tick);

/** One fixed step: the fish drift, the line flies or returns, and the 180 s guard ends a stall. */
export const stepReel = (state: ReelState): ReelState => {
  if (state.result !== null) return state;
  const tick = state.tick + 1;
  const seats: PerSeat<Angler> = {
    p1: { ...state.seats.p1, pond: stepPond(state.seats.p1.pond, state.base, tick) },
    p2: { ...state.seats.p2, pond: stepPond(state.seats.p2.pond, state.base, tick) },
  };
  const [a, b] = [seats.p1.points, seats.p2.points];
  const result = tick >= GUARD_TICKS ? (a === b ? "draw" : a > b ? "p1" : "p2") : null;
  return { ...state, tick, seats, result };
};

export const outcomeOf = (state: ReelState): RoundOutcome | null =>
  state.result === null ? null : { winner: state.result };

export const scoreOf = (state: ReelState): PerSeat<number> => ({
  p1: state.seats.p1.points,
  p2: state.seats.p2.points,
});

const hookView = (state: ReelState, seat: Seat): HookView => {
  const { hook } = state.seats[seat].pond;
  const angle = hook.phase === "aim" ? aimAngle(state.tick, state.swing) : hook.angle;
  const { x, y } = hookPoint(angle, hook.r);
  return {
    phase: hook.phase,
    angle,
    r: hook.r,
    x,
    y,
    reel: hook.caught && { big: hook.caught.big, pulls: hook.caught.pulls, need: hook.caught.need },
    lockLeft: hook.phase === "locked" ? Math.max(0, hook.lockUntil - state.tick) : 0,
  };
};

export const viewOf = (state: ReelState, seat: Seat): ReelView => ({
  you: seat,
  tick: state.tick,
  points: scoreOf(state),
  ready: isLegalTap(state, seat, { type: "tap" }),
  swing: state.swing,
  fish: state.seats[seat].pond.fish,
  jelly: state.seats[seat].pond.jelly,
  hook: hookView(state, seat),
  result: state.result,
});

export const legalTaps = (state: ReelState, seat: Seat): TapAction[] =>
  isLegalTap(state, seat, { type: "tap" }) ? [{ type: "tap" }] : [];
