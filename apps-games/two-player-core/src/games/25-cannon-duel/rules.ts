import type { Rng } from "@web-games/kit";
import { timingPosition } from "../../kits/aim/timing";
import { driftWind, rollWind } from "../../kits/aim/wind";
import { otherSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import {
  ANGLE_BAR,
  ANGLE_MAX,
  ANGLE_MIN,
  AUTO_LOCK_TICKS,
  BEAT_TICKS,
  MAX_FLIGHT_STEPS,
  MAX_SHOTS,
  POWER_BAR,
  POWER_MAX,
  POWER_MIN,
  WIND_CONFIG,
} from "./constants";
import { flyStep, frameFor, launchShell } from "./flight";
import { rollRidge, xForSeat } from "./terrain";
import type { CannonAction, CannonState, ShotEnd, ShotRecord } from "./types";

export const angleFromMarker = (marker: number): number =>
  ANGLE_MIN + (ANGLE_MAX - ANGLE_MIN) * marker;
export const powerFromMarker = (marker: number): number =>
  POWER_MIN + (POWER_MAX - POWER_MIN) * marker;

/** Marker (0 to 1) of the bar that is running, a pure function of the step; null when no bar runs. */
export const markerOf = (
  state: Pick<CannonState, "stage" | "stageTick" | "tick">,
): number | null => {
  if (state.stage === "angle") {
    return timingPosition({ ...ANGLE_BAR, startTick: state.stageTick }, state.tick);
  }
  if (state.stage === "power") {
    return timingPosition({ ...POWER_BAR, startTick: state.stageTick }, state.tick);
  }
  return null;
};

export const initialState = ({ rng, firstSeat }: InitContext): CannonState => ({
  tick: 0,
  turn: firstSeat,
  shots: { p1: 0, p2: 0 },
  stage: "angle",
  stageTick: 0,
  angle: null,
  power: null,
  ridge: rollRidge(rng),
  wind: rollWind(rng, WIND_CONFIG),
  flight: null,
  craters: [],
  last: null,
  lastBy: { p1: null, p2: null },
  winner: null,
  draw: false,
});

export const isLegal = (state: CannonState, seat: Seat, action: CannonAction): boolean =>
  action?.type === "stop" &&
  seat === state.turn &&
  (state.stage === "angle" || state.stage === "power");

/** Locks the running bar at the current marker: the angle, then the power and the shot. */
const lockBar = (state: CannonState): CannonState => {
  const marker = markerOf(state) ?? 0;
  if (state.stage === "angle") {
    return { ...state, stage: "power", stageTick: state.tick, angle: angleFromMarker(marker) };
  }
  const power = powerFromMarker(marker);
  const angle = state.angle ?? angleFromMarker(0);
  const shell = launchShell({ angle, power });
  return {
    ...state,
    stage: "flight",
    stageTick: state.tick,
    power,
    flight: { seat: state.turn, angle, power, shell, trail: [shell.pos] },
  };
};

export const apply = (state: CannonState, seat: Seat, action: CannonAction): CannonState => {
  if (!isLegal(state, seat, action)) throw new Error("cannon duel: stop is not legal now");
  return lockBar(state);
};

/** Ends a shot: a hit wins the round, a miss leaves a crater, drifts the wind and passes the turn. */
const finishShot = (state: CannonState, end: ShotEnd, rng: Rng): CannonState => {
  const flight = state.flight;
  if (flight === null) return state;
  const landing = flight.trail[flight.trail.length - 1] ?? flight.shell.pos;
  const record: ShotRecord = {
    seat: flight.seat,
    angle: flight.angle,
    power: flight.power,
    end,
    landing,
    path: flight.trail,
  };
  const base: CannonState = {
    ...state,
    flight: null,
    last: record,
    lastBy: { ...state.lastBy, [flight.seat]: record },
  };
  if (end === "hit") return { ...base, stage: "over", winner: flight.seat };
  const shots = { ...state.shots, [flight.seat]: state.shots[flight.seat] + 1 };
  const craters =
    end === "ground" ? [...state.craters, xForSeat(landing.x, flight.seat)] : state.craters;
  const wind = driftWind(state.wind, rng, WIND_CONFIG);
  if (shots.p1 >= MAX_SHOTS && shots.p2 >= MAX_SHOTS) {
    return { ...base, shots, craters, wind, stage: "over", draw: true };
  }
  return { ...base, shots, craters, wind, stage: "beat", stageTick: state.tick };
};

const stepFlight = (state: CannonState, rng: Rng): CannonState => {
  const flight = state.flight;
  if (flight === null) return state;
  const result = flyStep(flight.shell, frameFor(state, flight.seat));
  const moved = {
    ...state,
    flight: { ...flight, shell: result.shell, trail: [...flight.trail, result.point] },
  };
  if (result.end !== null) return finishShot(moved, result.end, rng);
  if (flight.trail.length > MAX_FLIGHT_STEPS) return finishShot(moved, "timeout", rng);
  return moved;
};

/** One fixed step: bars sweep (and lock themselves after 4 s), the shell flies, the beat counts down. */
export const step = (state: CannonState, rng: Rng): CannonState => {
  if (state.stage === "over") return state;
  const next = { ...state, tick: state.tick + 1 };
  switch (next.stage) {
    case "angle":
    case "power":
      return next.tick - next.stageTick >= AUTO_LOCK_TICKS ? lockBar(next) : next;
    case "flight":
      return stepFlight(next, rng);
    case "beat":
      return next.tick - next.stageTick >= BEAT_TICKS
        ? {
            ...next,
            turn: otherSeat(next.turn),
            stage: "angle",
            stageTick: next.tick,
            angle: null,
            power: null,
          }
        : next;
    default:
      return next;
  }
};

export const outcome = (state: CannonState): RoundOutcome | null => {
  if (state.winner !== null) return { winner: state.winner };
  return state.draw ? { winner: "draw" } : null;
};
