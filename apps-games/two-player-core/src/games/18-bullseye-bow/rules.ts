import type { Point } from "../../input/geometry";
import { driftWind, rollWind } from "../../kits/aim/wind";
import type { PerSeat, Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import {
  AUTO_RELEASE_STEPS,
  BEAT_STEPS,
  END_BEAT_STEPS,
  MAX_SHOTS,
  MIN_DRAG,
  REGULATION_SHOTS,
  SUDDEN_ROUNDS,
  WIND_CHANGE,
  WIND_MAX,
} from "./constants";
import { distanceOf, landingOf, ringPoints, sightBase, swayAt } from "./scoring";
import { endOf, endsEnd, isSudden, shooterOf, windIndexOf } from "./turns";
import type { BullseyeAction, BullseyeState, BullseyeView, Press, StuckArrow } from "./types";

const WIND_CONFIG = { maxStrength: WIND_MAX, maxChange: WIND_CHANGE };
/** Landing distances closer than this count as equal in sudden death. */
const SAME_DISTANCE = 1e-9;

export const initBullseye = (context: InitContext): BullseyeState => {
  const { rng } = context;
  let wind = rollWind(rng, WIND_CONFIG);
  const winds = [wind.accel];
  for (let i = 1; i < REGULATION_SHOTS / 2 + SUDDEN_ROUNDS; i += 1) {
    wind = driftWind(wind, rng, WIND_CONFIG);
    winds.push(wind.accel);
  }
  const phases = Array.from({ length: MAX_SHOTS }, () => ({
    x: rng.float(0, 2 * Math.PI),
    y: rng.float(0, 2 * Math.PI),
  }));
  return {
    tick: 0,
    firstSeat: context.firstSeat,
    winds,
    phases,
    shot: 0,
    phase: "aim",
    phaseTick: 0,
    beatLength: BEAT_STEPS,
    press: null,
    arrows: [],
    totals: { p1: 0, p2: 0 },
    winner: null,
  };
};

export const shooter = (state: BullseyeState): Seat => shooterOf(state.shot, state.firstSeat);
export const windNow = (state: BullseyeState): number => state.winds[windIndexOf(state.shot)] ?? 0;

/** The sight now: the finger's sight point plus the hand sway. Null when not aiming. */
export const sightNow = (state: BullseyeState): Point | null => {
  if (state.phase !== "aim") return null;
  const base = state.press ? sightBase(state.press.dx, state.press.dy) : { x: 0, y: 0 };
  const sway = swayAt(
    state.phases[state.shot] ?? { x: 0, y: 0 },
    state.phaseTick,
    state.press?.held ?? 0,
  );
  return { x: base.x + sway.x, y: base.y + sway.y };
};

const isAction = (action: unknown): action is BullseyeAction => {
  if (typeof action !== "object" || action === null) return false;
  const { type } = action as { type?: unknown };
  if (type === "aim") {
    const { dx, dy } = action as { dx?: unknown; dy?: unknown };
    return Number.isFinite(dx) && Number.isFinite(dy);
  }
  return type === "release" || type === "cancel";
};

export const isLegalBullseye = (
  state: BullseyeState,
  seat: Seat,
  action: BullseyeAction,
): boolean => {
  if (state.phase !== "aim" || seat !== shooter(state) || !isAction(action)) return false;
  return action.type === "aim" || state.press !== null;
};

/** Decides the match once the last needed arrow is down; null while shots remain. */
const decide = (
  state: BullseyeState,
  arrows: readonly StuckArrow[],
  totals: PerSeat<number>,
): BullseyeState["winner"] => {
  const { shot } = state;
  if (shot === REGULATION_SHOTS - 1) {
    return totals.p1 === totals.p2 ? null : totals.p1 > totals.p2 ? "p1" : "p2";
  }
  if (!isSudden(shot) || (shot - REGULATION_SHOTS) % 2 === 0) return null;
  const [first, second] = arrows.slice(-2);
  if (!first || !second) return null;
  if (Math.abs(first.dist - second.dist) > SAME_DISTANCE) {
    return first.dist < second.dist ? first.seat : second.seat;
  }
  return shot === MAX_SHOTS - 1 ? "draw" : null;
};

/** The arrow leaves at the current sight. */
const fire = (state: BullseyeState): BullseyeState => {
  const seat = shooter(state);
  const sight = sightNow(state) ?? { x: 0, y: 0 };
  const spot = landingOf(sight, windNow(state));
  const dist = distanceOf(spot);
  const sudden = isSudden(state.shot);
  const arrow: StuckArrow = {
    seat,
    shot: state.shot,
    x: spot.x,
    y: spot.y,
    dist,
    points: ringPoints(dist),
    sudden,
  };
  const arrows = [...state.arrows, arrow];
  const totals = sudden
    ? state.totals
    : { ...state.totals, [seat]: state.totals[seat] + arrow.points };
  const winner = decide(state, arrows, totals);
  return {
    ...state,
    arrows,
    totals,
    press: null,
    phase: winner === null ? "beat" : "over",
    phaseTick: 0,
    beatLength: endsEnd(state.shot) ? END_BEAT_STEPS : BEAT_STEPS,
    winner,
  };
};

export const applyBullseye = (
  state: BullseyeState,
  seat: Seat,
  action: BullseyeAction,
): BullseyeState => {
  if (!isLegalBullseye(state, seat, action)) {
    throw new Error(`bullseye bow: ${seat} cannot play ${JSON.stringify(action)} now`);
  }
  if (action.type === "aim") {
    const travel = Math.max(state.press?.travel ?? 0, Math.hypot(action.dx, action.dy));
    const press: Press = { dx: action.dx, dy: action.dy, travel, held: state.press?.held ?? 0 };
    return { ...state, press };
  }
  if (action.type === "cancel") return { ...state, press: null };
  // a drag shorter than the minimum is not a shot: the press is dropped and can be retried
  if ((state.press?.travel ?? 0) < MIN_DRAG) return { ...state, press: null };
  return fire(state);
};

/** One fixed step: the sway and the turn clock run, a held arrow lets go after 8 s, beats end. */
export const stepBullseye = (state: BullseyeState): BullseyeState => {
  if (state.phase === "over") return state;
  const tick = state.tick + 1;
  if (state.phase === "beat") {
    if (state.phaseTick + 1 < state.beatLength) {
      return { ...state, tick, phaseTick: state.phaseTick + 1 };
    }
    return { ...state, tick, shot: state.shot + 1, phase: "aim", phaseTick: 0 };
  }
  const press = state.press ? { ...state.press, held: state.press.held + 1 } : null;
  const next = { ...state, tick, phaseTick: state.phaseTick + 1, press };
  return press !== null && press.held >= AUTO_RELEASE_STEPS ? fire(next) : next;
};

export const outcomeBullseye = (state: BullseyeState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const scoreBullseye = (state: BullseyeState): PerSeat<number> => state.totals;

export const viewBullseye = (state: BullseyeState, seat: Seat): BullseyeView => {
  const who = shooter(state);
  const aiming = state.phase === "aim";
  const sight = sightNow(state);
  const fromShot = aiming ? state.shot : state.shot + 1;
  const left = (of: Seat): number => {
    let count = 0;
    for (let s = fromShot; s < REGULATION_SHOTS; s += 1) {
      if (shooterOf(s, state.firstSeat) === of) count += 1;
    }
    return count;
  };
  return {
    you: seat,
    tick: state.tick,
    phase: state.phase,
    shot: state.shot,
    end: endOf(state.shot),
    sudden: isSudden(state.shot),
    shooter: who,
    yourTurn: aiming && who === seat,
    wind: windNow(state),
    arrows: state.arrows,
    totals: state.totals,
    arrowsLeft: { p1: left("p1"), p2: left("p2") },
    turnAge: aiming ? state.phaseTick : 0,
    press: aiming && who === seat ? state.press : null,
    sight: who === seat ? sight : null,
    rivalSight: who === seat ? null : sight,
    winner: state.winner,
  };
};
