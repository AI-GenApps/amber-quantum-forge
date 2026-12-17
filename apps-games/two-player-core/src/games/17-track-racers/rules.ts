import { otherSeat, type PerSeat, SEATS, type Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import {
  ACCELERATION,
  BRAKING,
  DRAIN_FACTOR,
  GUARD_TICKS,
  HEAT_FILL_SECONDS,
  LAPS,
  RACE_LENGTH,
  SAFE_SPEED,
  SPIN_TICKS,
  STEPS_PER_SECOND,
  TOP_SPEED,
} from "./constants";
import { aheadOf, insideBend, lapsDone } from "./track";
import type { Car, CarView, TrackAction, TrackState, TrackView } from "./types";

const DT = 1 / STEPS_PER_SECOND;
const HEAT_FILL = DT / HEAT_FILL_SECONDS;
const EPSILON = 1e-9;

const START_CAR: Car = { s: 0, speed: 0, heat: 0, spin: 0, throttle: false };

export const initTrack = (firstSeat: Seat): TrackState => ({
  tick: 0,
  cars: { p1: START_CAR, p2: START_CAR },
  firstSeat,
  winner: null,
});

export const isLegalThrottle = (state: TrackState, seat: Seat, action: TrackAction): boolean =>
  state.winner === null &&
  SEATS.includes(seat) &&
  action !== null &&
  typeof action === "object" &&
  action.type === "throttle" &&
  typeof action.on === "boolean";

export const applyThrottle = (state: TrackState, seat: Seat, action: TrackAction): TrackState => ({
  ...state,
  cars: { ...state.cars, [seat]: { ...state.cars[seat], throttle: action.on } },
});

/** One fixed step of one car: speed, heat, spin-out and distance. */
export const stepCar = (car: Car): Car => {
  if (car.spin > 0) return { ...car, speed: 0, spin: car.spin - 1 };
  const change = car.throttle ? ACCELERATION * DT : -BRAKING * DT;
  const speed = Math.min(TOP_SPEED, Math.max(0, car.speed + change));
  const s = car.s + speed * DT;
  const hot = insideBend(s) && speed > SAFE_SPEED;
  const heat = Math.min(1, Math.max(0, car.heat + (hot ? HEAT_FILL : -HEAT_FILL * DRAIN_FACTOR)));
  if (heat >= 1 - EPSILON) return { ...car, s, speed: 0, heat: 0, spin: SPIN_TICKS };
  return { ...car, s, speed, heat };
};

const raceWinner = (state: TrackState): Seat | "draw" | null => {
  const [a, b] = [state.firstSeat, otherSeat(state.firstSeat)] as const;
  const done = { [a]: state.cars[a].s >= RACE_LENGTH, [b]: state.cars[b].s >= RACE_LENGTH };
  if (done[a] && done[b]) return state.cars[b].s > state.cars[a].s ? b : a;
  if (done[a]) return a;
  if (done[b]) return b;
  if (state.tick < GUARD_TICKS) return null;
  if (state.cars[a].s === state.cars[b].s) return "draw";
  return state.cars[a].s > state.cars[b].s ? a : b;
};

export const stepTrack = (state: TrackState): TrackState => {
  if (state.winner !== null) return state;
  const next: TrackState = {
    ...state,
    tick: state.tick + 1,
    cars: { p1: stepCar(state.cars.p1), p2: stepCar(state.cars.p2) },
  };
  return { ...next, winner: raceWinner(next) };
};

export const outcomeOf = (state: TrackState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

/** Laps done by each seat, capped at the race length. */
export const scoreOf = (state: TrackState): PerSeat<number> => ({
  p1: Math.min(LAPS, lapsDone(state.cars.p1.s)),
  p2: Math.min(LAPS, lapsDone(state.cars.p2.s)),
});

const carView = (car: Car): CarView => ({
  s: car.s,
  laps: Math.min(LAPS, lapsDone(car.s)),
  speed: car.speed,
  spinning: car.spin > 0,
});

export const viewOf = (state: TrackState, seat: Seat): TrackView => {
  const own = state.cars[seat];
  return {
    you: seat,
    tick: state.tick,
    cars: { p1: carView(state.cars.p1), p2: carView(state.cars.p2) },
    heat: own.heat,
    spin: own.spin,
    throttle: own.throttle,
    ahead: aheadOf(own.s),
    winner: state.winner,
  };
};
