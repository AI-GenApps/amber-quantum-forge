import { otherSeat, type PerSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import {
  FLIP_TICKS,
  FREEZE_TICKS,
  GUARD_TICKS,
  JUMP_LOCK_TICKS,
  JUMP_SPEED,
  REST_HEIGHT,
  START_X,
  TARGET_HITS,
} from "./constants";
import { carView, plankFromWorld } from "./frame";
import { stepWorld } from "./sim";
import type { Car, CarAction, CarClashView, CarEvent, CarState } from "./types";

const startCar = (seat: Seat, driving: boolean): Car => ({
  x: START_X[seat],
  y: REST_HEIGHT,
  a: 0,
  vx: 0,
  vy: 0,
  w: 0,
  facing: seat === "p1" ? 1 : -1,
  driving,
  grounded: true,
  canFlip: true,
  lock: 0,
  flip: 0,
  headCool: 0,
});

export const createState = (_context: InitContext): CarState => ({
  tick: 0,
  cars: { p1: startCar("p1", false), p2: startCar("p2", false) },
  plank: { angle: 0, spin: 0 },
  hits: { p1: 0, p2: 0 },
  freeze: 0,
  winner: null,
  events: [],
});

export const isLegal = (state: CarState, seat: Seat, action: CarAction): boolean => {
  if (state.winner !== null || (seat !== "p1" && seat !== "p2")) return false;
  if (action?.seat !== seat) return false;
  if (action.type === "drive") return typeof action.on === "boolean";
  return action.type === "jump";
};

const withCar = (state: CarState, seat: Seat, car: Car, event?: CarEvent): CarState => ({
  ...state,
  cars: { ...state.cars, [seat]: car },
  events: event ? [...state.events, event] : state.events,
});

/**
 * The drive button goes down or up; a jump tap jumps on the ground and flips in the air (once per
 * stretch of air). Taps in the 0.15 s after a jump, in the freeze, or with nothing to do are ignored.
 */
export const applyInput = (state: CarState, seat: Seat, action: CarAction): CarState => {
  if (!isLegal(state, seat, action)) {
    throw new Error(`98-car-clash: ${seat} sent an input the rules refuse`);
  }
  const car = state.cars[seat];
  if (action.type === "drive") {
    return car.driving === action.on ? state : withCar(state, seat, { ...car, driving: action.on });
  }
  if (state.freeze > 0 || car.lock > 0) return state;
  if (car.grounded) {
    return withCar(
      state,
      seat,
      { ...car, vy: JUMP_SPEED, grounded: false, lock: JUMP_LOCK_TICKS, canFlip: true },
      "jump",
    );
  }
  if (car.canFlip)
    return withCar(state, seat, { ...car, flip: FLIP_TICKS, canFlip: false }, "flip");
  return state;
};

const decide = (hits: PerSeat<number>): Seat | "draw" => {
  if (hits.p1 === hits.p2) return "draw";
  return hits.p1 > hits.p2 ? "p1" : "p2";
};

/** One fixed step: the freeze after a point, or the cars and the plank, points and the guard. */
export const stepState = (state: CarState): CarState => {
  const tick = state.tick + 1;
  if (state.winner !== null) return { ...state, tick, events: [] };
  if (state.freeze > 0) {
    const freeze = state.freeze - 1;
    if (freeze > 0) return { ...state, tick, freeze, events: [] };
    return {
      ...state,
      tick,
      freeze: 0,
      cars: {
        p1: startCar("p1", state.cars.p1.driving),
        p2: startCar("p2", state.cars.p2.driving),
      },
      plank: { angle: 0, spin: 0 },
      events: ["reset"],
    };
  }
  const moved = stepWorld(state.cars, state.plank);
  let hits = state.hits;
  let freeze = 0;
  const events = [...moved.events];
  let winner: CarState["winner"] = null;
  if (moved.scored.length > 0) {
    hits = { ...hits };
    const next = { p1: hits.p1, p2: hits.p2 };
    for (const seat of moved.scored) next[seat] += 1;
    hits = next;
    freeze = FREEZE_TICKS;
    events.push("freeze");
    if (Math.max(hits.p1, hits.p2) >= TARGET_HITS && hits.p1 !== hits.p2) winner = decide(hits);
  }
  if (winner === null && tick >= GUARD_TICKS) winner = decide(hits);
  return { ...state, tick, cars: moved.cars, plank: moved.plank, hits, freeze, winner, events };
};

export const outcome = (state: CarState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const score = (state: CarState): PerSeat<number> => state.hits;

export const view = (state: CarState, seat: Seat): CarClashView => ({
  you: seat,
  tick: state.tick,
  own: carView(seat, state.cars[seat]),
  rival: carView(seat, state.cars[otherSeat(seat)]),
  plank: plankFromWorld(seat, state.plank),
  hits: { own: state.hits[seat], rival: state.hits[otherSeat(seat)] },
  frozen: state.freeze > 0,
  ended: state.winner !== null,
  events: state.events,
});
