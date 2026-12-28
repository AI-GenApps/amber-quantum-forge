import type { Rng } from "@web-games/kit";
import type { PerSeat, Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import { advanceDist, barrier, drive, moveCars } from "./car";
import { GATES, GRID_JITTER, GRID_Y, LANE, LAP, LAPS, LEFT_X, RACE_TICKS } from "./constants";
import { frameAt } from "./track";
import type { Car, CarAction, CarState, Vec } from "./types";

const ZERO: Vec = { x: 0, y: 0 };

/** On the grid just behind the start line, facing up the screen; the seat that starts takes the inner lane. */
const gridCar = (lane: number, back: number): Car => ({
  x: LEFT_X + lane,
  y: GRID_Y + back,
  heading: -Math.PI / 2,
  speed: 0,
  dist: frameAt(LEFT_X + lane, GRID_Y + back).s - LAP,
  laps: 0,
  gate: 0,
});

/** Each car sits within 1.5 units of the grid mark, the seeded jitter being the only chance in a race. */
/**
 * The grid with `inside` in the better lane. Without `inside`, a seeded coin picks it, so the
 * round's first seat gets no edge.
 */
export const startRace = (rng: Rng, inside?: Seat): CarState => {
  const p1Back = rng.float(-GRID_JITTER, GRID_JITTER);
  const p2Back = rng.float(-GRID_JITTER, GRID_JITTER);
  const lane: Seat = inside ?? (rng.chance(0.5) ? "p1" : "p2");
  return {
    tick: 0,
    cars: {
      p1: gridCar(lane === "p1" ? LANE : -LANE, p1Back),
      p2: gridCar(lane === "p2" ? LANE : -LANE, p2Back),
    },
    sticks: { p1: ZERO, p2: ZERO },
    result: null,
  };
};

export const initialState = ({ rng }: InitContext): CarState => startRace(rng);

/** A seat's stick (x right, y up on its own screen) as a world vector: seat 2 sits turned half a turn. */
export const stickToWorld = (seat: Seat, x: number, y: number): Vec => {
  const cx = Math.min(1, Math.max(-1, x));
  const cy = Math.min(1, Math.max(-1, y));
  const length = Math.hypot(cx, cy);
  const scale = length > 1 ? 1 / length : 1;
  return seat === "p1" ? { x: cx * scale, y: -cy * scale } : { x: -cx * scale, y: cy * scale };
};

const isAction = (action: unknown): action is CarAction => {
  if (typeof action !== "object" || action === null) return false;
  const { type, seat } = action as { type?: unknown; seat?: unknown };
  if (seat !== undefined && seat !== "p1" && seat !== "p2") return false;
  if (type === "release") return true;
  const { x, y } = action as { x?: unknown; y?: unknown };
  return (
    type === "steer" &&
    typeof x === "number" &&
    typeof y === "number" &&
    Number.isFinite(x) &&
    Number.isFinite(y)
  );
};

/** A steer or release is legal while the race runs, for the seat that sends it. */
export const isLegalInput = (state: CarState, seat: Seat, action: CarAction): boolean =>
  isAction(action) && state.result === null && (action.seat === undefined || action.seat === seat);

export const applyInput = (state: CarState, seat: Seat, action: CarAction): CarState => {
  if (!isLegalInput(state, seat, action)) {
    throw new Error(`circuit cars: ${seat} cannot send ${String((action as CarAction)?.type)} now`);
  }
  const stick = action.type === "release" ? ZERO : stickToWorld(seat, action.x, action.y);
  return { ...state, sticks: { ...state.sticks, [seat]: stick } };
};

/** Gates must be crossed in order; the start line then counts the lap. Reversing gains nothing. */
export const crossGates = (car: Car): Car => {
  let { gate, laps } = car;
  const g = GATES[gate + 1];
  if (gate < 3 && g !== undefined && car.dist >= laps * LAP + g) gate += 1;
  else if (gate === 3 && car.dist >= (laps + 1) * LAP) {
    gate = 0;
    laps += 1;
  }
  return { ...car, gate, laps };
};

/** The lap a car is on, 1 to 7. */
export const lapOf = (car: Pick<Car, "laps">): number => Math.min(LAPS, car.laps + 1);

/** The race is decided when a car finishes its laps (the further one if both do) or the clock runs out. */
const decide = (cars: PerSeat<Car>, tick: number): CarState["result"] => {
  const done = (c: Car): boolean => c.laps >= LAPS;
  if (!done(cars.p1) && !done(cars.p2) && tick < RACE_TICKS) return null;
  if (cars.p1.dist === cars.p2.dist) return "draw";
  return cars.p1.dist > cars.p2.dist ? "p1" : "p2";
};

/** One fixed step: the cars drive and bump, the barriers hold them in, gates and laps count, the finish is judged. */
export const stepCars = (state: CarState, rng: Rng): CarState => {
  if (state.result !== null) return state;
  const driven = [
    drive(state.cars.p1, state.sticks.p1),
    drive(state.cars.p2, state.sticks.p2),
  ] as const;
  const moved = moveCars(driven[0], driven[1], rng);
  const next: PerSeat<Car> = { p1: moved.cars[0], p2: moved.cars[1] };
  const finish = (seat: Seat): Car => {
    const held = barrier(next[seat]);
    return crossGates({ ...held, dist: advanceDist(state.cars[seat], held) });
  };
  const cars: PerSeat<Car> = { p1: finish("p1"), p2: finish("p2") };
  const tick = state.tick + 1;
  return { ...state, tick, cars, result: decide(cars, tick) };
};

export const outcomeOf = (state: CarState): RoundOutcome | null =>
  state.result === null ? null : { winner: state.result };
