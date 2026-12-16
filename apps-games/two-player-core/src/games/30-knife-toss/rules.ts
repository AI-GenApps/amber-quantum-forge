import { type PerSeat, SEATS, type Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import {
  BASE_SPEED,
  BLADES_PER_LOG,
  COOLDOWN_TICKS,
  EASE_TICKS,
  FACING,
  FAST_AT,
  FAST_SPEED,
  FLIGHT_TICKS,
  GUARD_TICKS,
  SEPARATION,
  SLOTS,
  WIN_POINTS,
} from "./constants";
import {
  angularDistance,
  degreesPerStep,
  easeFactor,
  flipInterval,
  normalise,
  obstaclesFor,
} from "./plan";
import type { Blade, KnifeAction, KnifeState, KnifeView } from "./types";

const both = <T>(value: T): PerSeat<T> => ({ p1: value, p2: value });

export const initKnife = (firstSeat: Seat, plan: number): KnifeState => ({
  tick: 0,
  plan,
  firstSeat,
  angle: 0,
  heading: 1,
  flipIndex: 0,
  flipAt: flipInterval(plan, 0),
  easeStart: null,
  stage: 0,
  blades: obstaclesFor(plan, 0),
  flying: [],
  hand: both(BLADES_PER_LOG),
  stuck: both(0),
  lost: both(0),
  points: both(0),
  lastThrow: both(-COOLDOWN_TICKS),
  suddenDeath: false,
  winner: null,
});

/** Turning speed now, in degrees a second (signed). */
export const omegaOf = (state: KnifeState): number => {
  const fast = Math.max(state.points.p1, state.points.p2) >= FAST_AT;
  const speed = fast ? FAST_SPEED : BASE_SPEED;
  const factor = state.easeStart === null ? 1 : easeFactor(state.tick - state.easeStart);
  return speed * state.heading * factor;
};

export const cooldownLeft = (state: KnifeState, seat: Seat): number =>
  Math.max(0, state.lastThrow[seat] + COOLDOWN_TICKS - state.tick);

export const isLegalThrow = (state: KnifeState, seat: Seat, action: KnifeAction): boolean =>
  state.winner === null &&
  SEATS.includes(seat) &&
  action !== null &&
  typeof action === "object" &&
  action.type === "throw" &&
  state.hand[seat] > 0 &&
  cooldownLeft(state, seat) === 0;

export const applyThrow = (state: KnifeState, seat: Seat): KnifeState => ({
  ...state,
  hand: { ...state.hand, [seat]: state.hand[seat] - 1 },
  lastThrow: { ...state.lastThrow, [seat]: state.tick },
  flying: [...state.flying, { seat, lands: state.tick + FLIGHT_TICKS }],
});

/** The angle on the log a blade thrown from `seat` would land at, if the log is at `logAngle`. */
export const landingAngle = (seat: Seat, logAngle: number): number =>
  normalise(FACING[seat] - logAngle);

/** Whether a blade at `angle` on the log would clash with a blade already in it. */
export const clashes = (blades: readonly Blade[], angle: number): boolean =>
  blades.some((blade) => angularDistance(blade.angle, angle) < SEPARATION);

const splitLog = (state: KnifeState): KnifeState => ({
  ...state,
  stage: state.stage + 1,
  blades: obstaclesFor(state.plan, state.stage + 1),
  flying: [],
  hand: both(BLADES_PER_LOG),
  stuck: both(0),
  lost: both(0),
});

const land = (state: KnifeState, seat: Seat): KnifeState => {
  const angle = landingAngle(seat, state.angle);
  if (clashes(state.blades, angle)) {
    return {
      ...state,
      points: { ...state.points, [seat]: Math.max(0, state.points[seat] - 1) },
      lost: { ...state.lost, [seat]: state.lost[seat] + 1 },
    };
  }
  const points = state.points[seat] + 1;
  return {
    ...state,
    blades: [...state.blades, { angle, owner: seat }],
    points: { ...state.points, [seat]: points },
    stuck: { ...state.stuck, [seat]: state.stuck[seat] + 1 },
    winner: points >= WIN_POINTS || state.suddenDeath ? seat : null,
  };
};

const turn = (state: KnifeState): KnifeState => {
  const angle = normalise(state.angle + degreesPerStep(omegaOf(state)));
  if (state.easeStart === null) {
    return state.tick >= state.flipAt
      ? { ...state, angle, easeStart: state.tick }
      : { ...state, angle };
  }
  if (state.tick - state.easeStart < EASE_TICKS) return { ...state, angle };
  const flipIndex = state.flipIndex + 1;
  return {
    ...state,
    angle,
    heading: state.heading === 1 ? -1 : 1,
    flipIndex,
    flipAt: state.tick + flipInterval(state.plan, flipIndex),
    easeStart: null,
  };
};

/** Blades whose flight ends this step land in the order they were thrown. */
const landings = (state: KnifeState): KnifeState => {
  const due = state.flying.filter((blade) => blade.lands <= state.tick);
  let next: KnifeState = { ...state, flying: state.flying.filter((b) => b.lands > state.tick) };
  for (const blade of due) {
    if (next.winner === null) next = land(next, blade.seat);
  }
  return next;
};

const finishLog = (state: KnifeState): KnifeState => {
  if (state.winner !== null) return state;
  const stuck = state.blades.filter((blade) => blade.owner !== null).length;
  const empty = state.hand.p1 === 0 && state.hand.p2 === 0 && state.flying.length === 0;
  return stuck >= SLOTS || empty ? splitLog(state) : state;
};

const guard = (state: KnifeState): KnifeState => {
  if (state.winner !== null || state.suddenDeath || state.tick < GUARD_TICKS) return state;
  const { p1, p2 } = state.points;
  if (p1 === p2) return { ...state, suddenDeath: true };
  return { ...state, winner: p1 > p2 ? "p1" : "p2" };
};

export const stepKnife = (state: KnifeState): KnifeState => {
  if (state.winner !== null) return state;
  return guard(finishLog(landings(turn({ ...state, tick: state.tick + 1 }))));
};

export const outcomeOf = (state: KnifeState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const scoreOf = (state: KnifeState): PerSeat<number> => state.points;

export const viewOf = (state: KnifeState, seat: Seat): KnifeView => ({
  you: seat,
  tick: state.tick,
  angle: state.angle,
  omega: omegaOf(state),
  stage: state.stage,
  blades: state.blades,
  flying: state.flying,
  hand: state.hand,
  stuck: state.stuck,
  lost: state.lost,
  points: state.points,
  cooldown: cooldownLeft(state, seat),
  suddenDeath: state.suddenDeath,
  winner: state.winner,
});
