import type { Point } from "../../input/geometry";
import { otherSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import {
  AIM_LIMIT_TICKS,
  CARD_TICKS,
  MIN_HOLD_TICKS,
  MIN_POWER,
  TRAIL_EVERY,
  TRAIL_MAX,
} from "./constants";
import { cupSpot, startFlight, stepFlight, teeSpot } from "./flight";
import { decide, holeResult } from "./scoring";
import { chargeAt, fingerAngle, pullShot } from "./shot";
import { mirrorTop } from "./top-course";
import type {
  Course,
  FlightState,
  PuttAction,
  PuttConfig,
  PuttState,
  Shot,
  ShotEnd,
  ShotRecord,
} from "./types";

export const courseOf = (state: PuttState): Course => state.courses[state.hole] as Course;

const bothAt = (p: Point): { p1: Point; p2: Point } => ({ p1: p, p2: p });

/** A fresh hole: both balls on the tee, the first seat alternating every hole. */
const startHole = (state: PuttState, hole: number, first: Seat): PuttState => {
  const tee = teeSpot(state.courses[hole] as Course);
  return {
    ...state,
    hole,
    stage: "aim",
    stageTick: state.tick,
    turn: first,
    holeFirst: first,
    lies: bothAt(tee),
    used: { p1: 0, p2: 0 },
    holed: { p1: false, p2: false },
    aim: null,
    holdTick: null,
    flight: null,
    shot: null,
    trail: [],
    last: null,
  };
};

export const initialState = (config: PuttConfig, { rng, firstSeat }: InitContext): PuttState => {
  const count = config.matchHoles + config.suddenDeath;
  const courses = config.courses
    .slice(0, count)
    .map((course) => (course.plane === "top" && rng.chance(0.5) ? mirrorTop(course) : course));
  const base: PuttState = {
    config,
    tick: 0,
    hole: 0,
    courses,
    stage: "aim",
    stageTick: 0,
    turn: firstSeat,
    holeFirst: firstSeat,
    lies: bothAt({ x: 0, y: 0 }),
    used: { p1: 0, p2: 0 },
    holed: { p1: false, p2: false },
    aim: null,
    holdTick: null,
    flight: null,
    shot: null,
    trail: [],
    last: null,
    lastBy: { p1: null, p2: null },
    history: [],
    decision: null,
    winner: null,
  };
  return startHole(base, 0, firstSeat);
};

export const isLegal = (state: PuttState, seat: Seat, action: PuttAction): boolean => {
  if (state.stage !== "aim" || seat !== state.turn) return false;
  const pull = state.config.input === "pull";
  switch (action?.type) {
    case "aim":
      return Number.isFinite(action.dx) && Number.isFinite(action.dy);
    case "hold":
      return !pull && state.holdTick === null;
    case "release":
      return pull ? state.aim !== null : state.holdTick !== null;
    case "cancel":
      return state.aim !== null || state.holdTick !== null;
    default:
      return false;
  }
};

/** The shot a release would fire now, or null when it would be cancelled. */
export const releasedShot = (state: PuttState): Shot | null => {
  const { config } = state;
  if (config.input === "pull") return state.aim === null ? null : pullShot(config, state.aim);
  if (state.holdTick === null || state.tick - state.holdTick < MIN_HOLD_TICKS) return null;
  const power = chargeAt(state.tick - state.holdTick);
  return power < MIN_POWER ? null : { angle: fingerAngle(config, state.aim), power };
};

const launch = (state: PuttState, shot: Shot): PuttState => {
  const seat = state.turn;
  const from = state.lies[seat];
  return {
    ...state,
    stage: "flight",
    stageTick: state.tick,
    used: { ...state.used, [seat]: state.used[seat] + 1 },
    aim: null,
    holdTick: null,
    shot,
    flight: startFlight(state.config, from, shot),
    trail: [from],
  };
};

const release = (state: PuttState): PuttState => {
  const shot = releasedShot(state);
  return shot === null ? { ...state, aim: null, holdTick: null } : launch(state, shot);
};

export const apply = (state: PuttState, _seat: Seat, action: PuttAction): PuttState => {
  switch (action.type) {
    case "aim":
      return { ...state, aim: { dx: action.dx, dy: action.dy } };
    case "hold":
      return { ...state, holdTick: state.tick };
    case "release":
      return release(state);
    default:
      return { ...state, aim: null, holdTick: null };
  }
};

/** Ends a shot: records it, parks the ball and starts the result beat. */
const finishShot = (state: PuttState, end: ShotEnd, flight: FlightState | null): PuttState => {
  const seat = state.turn;
  const from = state.lies[seat];
  const rest = flight === null ? from : { x: flight.ball.x, y: flight.ball.y };
  const to = end === "holed" ? cupSpot(courseOf(state)) : end === "rest" ? rest : from;
  const record: ShotRecord = {
    seat,
    angle: state.shot?.angle ?? 0,
    power: state.shot?.power ?? 0,
    end,
    lip: flight?.lip ?? false,
    nudged: flight?.nudged ?? false,
    from,
    to,
  };
  return {
    ...state,
    stage: "beat",
    stageTick: state.tick,
    lies: end === "holed" || end === "rest" ? { ...state.lies, [seat]: to } : state.lies,
    holed: end === "holed" ? { ...state.holed, [seat]: true } : state.holed,
    flight: null,
    last: record,
    lastBy: { ...state.lastBy, [seat]: record },
  };
};

/** The aim time ran out: fire a shot that is armed, else lose the try. */
const timeUp = (state: PuttState): PuttState => {
  const shot = releasedShot(state);
  if (shot !== null) return launch(state, shot);
  const lost = { ...state, used: { ...state.used, [state.turn]: state.used[state.turn] + 1 } };
  return finishShot({ ...lost, aim: null, holdTick: null, shot: null }, "timeout", null);
};

const isDone = (state: PuttState, seat: Seat): boolean =>
  state.holed[seat] || state.used[seat] >= state.config.maxTries;

/** After a result beat: the next seat to try, or the end of the hole. */
const afterBeat = (state: PuttState): PuttState => {
  const other = otherSeat(state.turn);
  if (!isDone(state, other)) return { ...state, stage: "aim", stageTick: state.tick, turn: other };
  if (!isDone(state, state.turn)) return { ...state, stage: "aim", stageTick: state.tick };
  const history = [...state.history, holeResult(state.config, state.used, state.holed)];
  return {
    ...state,
    stage: "card",
    stageTick: state.tick,
    history,
    decision: decide(state.config, history),
  };
};

const afterCard = (state: PuttState): PuttState =>
  state.decision === null
    ? startHole(state, state.hole + 1, otherSeat(state.holeFirst))
    : { ...state, stage: "over", stageTick: state.tick, winner: state.decision };

/** One fixed step: the aim timer, the ball, or the beat and card timers. */
export const step = (state: PuttState): PuttState => {
  const now = { ...state, tick: state.tick + 1 };
  const age = now.tick - now.stageTick;
  switch (now.stage) {
    case "aim":
      return age > AIM_LIMIT_TICKS ? timeUp(now) : now;
    case "flight": {
      const stepped = stepFlight(now.config, courseOf(now), now.flight as FlightState, state.tick);
      if (stepped.end !== null) return finishShot(now, stepped.end, stepped.flight);
      const trail =
        stepped.flight.ticks % TRAIL_EVERY === 0
          ? [
              ...now.trail.slice(1 - TRAIL_MAX),
              { x: stepped.flight.ball.x, y: stepped.flight.ball.y },
            ]
          : now.trail;
      return { ...now, flight: stepped.flight, trail };
    }
    case "beat":
      return age >= now.config.beatTicks ? afterBeat(now) : now;
    case "card":
      return age >= CARD_TICKS ? afterCard(now) : now;
    default:
      return now;
  }
};

export const outcome = (state: PuttState): RoundOutcome | null =>
  state.stage === "over" && state.winner !== null ? { winner: state.winner } : null;
