import type { Rng } from "@web-games/kit";
import type { PerSeat, Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import {
  bit,
  CHANGE_TICKS,
  generateRows,
  HORIZON,
  LANES,
  ROUND_CAP,
  START_LANE,
  speedAt,
} from "./rows";
import type { Car, RoadState, RoadView, RowView, SteerAction } from "./types";

const freshCar = (): Car => ({
  lane: START_LANE,
  from: START_LANE,
  lockUntil: 0,
  crashedAt: null,
});

export const initRoad = (rng: Rng): RoadState => ({
  tick: 0,
  rows: generateRows(rng),
  cursor: 0,
  cars: { p1: freshCar(), p2: freshCar() },
  result: null,
});

const isSteer = (action: unknown): action is SteerAction =>
  typeof action === "object" &&
  action !== null &&
  (action as SteerAction).type === "steer" &&
  ((action as SteerAction).dir === -1 || (action as SteerAction).dir === 1);

/** A change is legal on a running car that is not mid-change and has a lane to move into. */
export const isLegalSteer = (state: RoadState, seat: Seat, action: SteerAction): boolean => {
  if (!isSteer(action) || state.result !== null) return false;
  const car = state.cars[seat];
  if (car.crashedAt !== null || state.tick < car.lockUntil) return false;
  const lane = car.lane + action.dir;
  return lane >= 0 && lane < LANES;
};

export const applySteer = (state: RoadState, seat: Seat, action: SteerAction): RoadState => {
  if (!isLegalSteer(state, seat, action)) {
    throw new Error(`road dodge: ${seat} cannot steer ${String((action as SteerAction)?.dir)} now`);
  }
  const car = state.cars[seat];
  const moved: Car = {
    ...car,
    from: car.lane,
    lane: car.lane + action.dir,
    lockUntil: state.tick + CHANGE_TICKS,
  };
  return { ...state, cars: { ...state.cars, [seat]: moved } };
};

/** The lanes a car covers: while it changes lane it covers both the old and the new one. */
export const coveredLanes = (car: Car, tick: number): number =>
  bit(car.lane) | (tick < car.lockUntil ? bit(car.from) : 0);

const resultOf = (cars: PerSeat<Car>, tick: number): RoadState["result"] => {
  const out1 = cars.p1.crashedAt !== null;
  const out2 = cars.p2.crashedAt !== null;
  if (out1 && out2) return "draw";
  if (out1) return "p2";
  if (out2) return "p1";
  return tick >= ROUND_CAP ? "draw" : null;
};

/** One fixed step: rows that reach the cars now crash every car that covers a blocked lane. */
export const stepRoad = (state: RoadState): RoadState => {
  if (state.result !== null) return state;
  const tick = state.tick + 1;
  let { cursor } = state;
  let cars = state.cars;
  for (
    let row = state.rows[cursor];
    row !== undefined && row.at <= tick;
    row = state.rows[cursor]
  ) {
    for (const seat of ["p1", "p2"] as const) {
      const car = cars[seat];
      if (car.crashedAt === null && (row.mask & coveredLanes(car, tick)) !== 0) {
        cars = { ...cars, [seat]: { ...car, crashedAt: tick } };
      }
    }
    cursor += 1;
  }
  return { ...state, tick, cursor, cars, result: resultOf(cars, tick) };
};

export const outcomeOf = (state: RoadState): RoundOutcome | null =>
  state.result === null ? null : { winner: state.result };

const survivalOf = (state: RoadState, seat: Seat): number =>
  state.cars[seat].crashedAt ?? state.tick;

export const scoreOf = (state: RoadState): PerSeat<number> => ({
  p1: survivalOf(state, "p1"),
  p2: survivalOf(state, "p2"),
});

const rowsAhead = (state: RoadState): RowView[] => {
  const speed = speedAt(state.tick);
  const out: RowView[] = [];
  for (let i = state.cursor; i < state.rows.length; i += 1) {
    const row = state.rows[i];
    if (row === undefined || row.at - state.tick > HORIZON) break;
    const ticks = row.at - state.tick;
    out.push({ id: row.id, mask: row.mask, ticks, distance: Math.round((ticks * speed) / 60) });
  }
  return out;
};

export const viewOf = (state: RoadState, seat: Seat): RoadView => {
  const car = state.cars[seat];
  return {
    you: seat,
    tick: state.tick,
    speed: speedAt(state.tick),
    lane: car.lane,
    from: car.from,
    moving: state.tick < car.lockUntil,
    crashed: car.crashedAt !== null,
    rows: rowsAhead(state),
    survival: scoreOf(state),
    result: state.result,
  };
};

export const legalSteers = (state: RoadState, seat: Seat): SteerAction[] =>
  ([-1, 1] as const)
    .map((dir): SteerAction => ({ type: "steer", dir }))
    .filter((action) => isLegalSteer(state, seat, action));
