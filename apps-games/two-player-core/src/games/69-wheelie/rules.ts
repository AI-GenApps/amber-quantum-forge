import type { Rng } from "@web-games/kit";
import type { PerSeat, Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import {
  DRAW_WITHIN,
  GUST_EVERY,
  GUST_SIZE,
  LEAD_IN_STEPS,
  ROUND_STEPS,
  STEPS_PER_SECOND,
} from "./constants";
import { closeRun, heldSteps, isDone, newBike, settleRun, stepPitch } from "./physics";
import type { Bike, BikeView, WheelieAction, WheelieState, WheelieView } from "./types";

export const initWheelie = (): WheelieState => ({
  tick: 0,
  bikes: { p1: newBike(), p2: newBike() },
  over: false,
});

export const isLegalHold = (state: WheelieState, seat: Seat, action: WheelieAction): boolean =>
  !state.over &&
  (seat === "p1" || seat === "p2") &&
  typeof action === "object" &&
  action !== null &&
  action.type === "hold" &&
  typeof action.brake === "boolean" &&
  typeof action.throttle === "boolean";

export const applyHold = (state: WheelieState, seat: Seat, action: WheelieAction): WheelieState => {
  if (!isLegalHold(state, seat, action)) throw new Error(`wheelie: ${seat} cannot hold now`);
  const bike = { ...state.bikes[seat], brake: action.brake, throttle: action.throttle };
  return { ...state, bikes: { ...state.bikes, [seat]: bike } };
};

/** The kick both bikes get at every 8 s mark: the same size and direction for both, from the round's rng. */
const gustAt = (tick: number, rng: Rng): number =>
  tick % GUST_EVERY === 0 ? (rng.chance(0.5) ? GUST_SIZE : -GUST_SIZE) : 0;

const advance = (bike: Bike, tick: number, gust: number): Bike =>
  isDone(bike) ? bike : settleRun(stepPitch(bike, gust), tick);

export const stepWheelie = (state: WheelieState, rng: Rng): WheelieState => {
  if (state.over) return state;
  const tick = state.tick + 1;
  const gust = gustAt(tick, rng);
  let bikes: PerSeat<Bike> = {
    p1: advance(state.bikes.p1, tick, gust),
    p2: advance(state.bikes.p2, tick, gust),
  };
  const finished = isDone(bikes.p1) && isDone(bikes.p2);
  if (!finished && tick >= ROUND_STEPS)
    bikes = { p1: closeRun(bikes.p1, tick), p2: closeRun(bikes.p2, tick) };
  return { tick, bikes, over: finished || tick >= ROUND_STEPS };
};

/** Longer wheelie wins; times within 0.05 s (3 steps) draw the round. */
export const outcomeOf = (state: WheelieState): RoundOutcome | null => {
  if (!state.over) return null;
  const { p1, p2 } = state.bikes;
  if (Math.abs(p1.time - p2.time) <= DRAW_WITHIN) return { winner: "draw" };
  return { winner: p1.time > p2.time ? "p1" : "p2" };
};

/** Each seat's wheelie time in seconds, live while the run goes on. */
export const scoreOf = (state: WheelieState): PerSeat<number> => ({
  p1: heldSteps(state.bikes.p1, state.tick) / STEPS_PER_SECOND,
  p2: heldSteps(state.bikes.p2, state.tick) / STEPS_PER_SECOND,
});

const bikeView = (bike: Bike, tick: number): BikeView => ({
  ...bike,
  done: isDone(bike),
  held: heldSteps(bike, tick),
});

export const viewOf = (state: WheelieState, seat: Seat): WheelieView => ({
  you: seat,
  tick: state.tick,
  bikes: { p1: bikeView(state.bikes.p1, state.tick), p2: bikeView(state.bikes.p2, state.tick) },
  leadInLeft: Math.max(0, LEAD_IN_STEPS - state.tick),
  roundLeft: Math.max(0, ROUND_STEPS - state.tick),
  over: state.over,
});
