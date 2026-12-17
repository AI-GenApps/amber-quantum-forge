import type { Rng } from "@web-games/kit";
import type { PerSeat, Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import {
  DISH_LIFE_TICKS,
  DISH_VALUES,
  DISH_WEIGHTS,
  FIRST_SPAWN_TICKS,
  FLASH_TICKS,
  MAX_DISHES,
  MISS_LOCKOUT_TICKS,
  POINTS_TO_WIN,
  RING_DEGREES_PER_STEP,
  SLOTS,
  SPAWN_MAX_TICKS,
  SPAWN_MIN_TICKS,
} from "./config";
import { dishAngle, halfOf, stepsInHalf } from "./geometry";
import type { Dish, DishKind, Flash, SushiAction, SushiState, SushiView } from "./types";

const KINDS: readonly DishKind[] = ["slice", "rice", "decoy"];

const both = <T>(value: T): PerSeat<T> => ({ p1: value, p2: value });

export const initialState = (rng: Rng): SushiState => ({
  tick: 0,
  rotation: rng.float(0, 360),
  dishes: [],
  nextId: 1,
  spawnIn: FIRST_SPAWN_TICKS,
  scores: both(0),
  locks: both(0),
  flashes: both<Flash | null>(null),
  winner: null,
});

/** The dish a tap names, if it is on the ring. */
const findDish = (state: SushiState, id: number): Dish | undefined =>
  state.dishes.find((dish) => dish.id === id);

/**
 * A tap is legal for a seat that is not locked out while the round runs: on empty ring (`null`)
 * or on a dish whose centre is in the seat's own half.
 */
export const isLegal = (state: SushiState, seat: Seat, action: SushiAction): boolean => {
  if (state.winner !== null) return false;
  if (seat !== "p1" && seat !== "p2") return false;
  if (action?.type !== "tap" || state.locks[seat] > 0) return false;
  if (action.dish === null) return true;
  if (typeof action.dish !== "number" || !Number.isInteger(action.dish)) return false;
  const dish = findDish(state, action.dish);
  return dish !== undefined && halfOf(dishAngle(dish, state.rotation)) === seat;
};

const withFlash = (state: SushiState, seat: Seat, flash: Flash): PerSeat<Flash | null> => ({
  ...state.flashes,
  [seat]: flash,
});

export const apply = (state: SushiState, seat: Seat, action: SushiAction): SushiState => {
  if (!isLegal(state, seat, action)) {
    throw new Error(`42-sushi-snatch: ${seat} cannot tap ${JSON.stringify(action)} now`);
  }
  if (action.dish === null) {
    return { ...state, locks: { ...state.locks, [seat]: MISS_LOCKOUT_TICKS } };
  }
  const dish = findDish(state, action.dish) as Dish;
  const value = DISH_VALUES[dish.kind];
  const points = Math.max(0, state.scores[seat] + value);
  const flash: Flash = {
    value,
    kind: dish.kind,
    angle: dishAngle(dish, state.rotation),
    age: 0,
  };
  return {
    ...state,
    dishes: state.dishes.filter((d) => d.id !== dish.id),
    scores: { ...state.scores, [seat]: points },
    flashes: withFlash(state, seat, flash),
    winner: points >= POINTS_TO_WIN ? seat : null,
  };
};

const spawn = (state: SushiState, rng: Rng): SushiState => {
  const taken = new Set(state.dishes.map((dish) => dish.slot));
  const free = Array.from({ length: SLOTS }, (_, slot) => slot).filter((slot) => !taken.has(slot));
  const kind = rng.weighted(KINDS, DISH_WEIGHTS);
  const slot = rng.pick(free);
  const dish: Dish = { id: state.nextId, kind, slot, age: 0 };
  return {
    ...state,
    dishes: [...state.dishes, dish],
    nextId: state.nextId + 1,
    spawnIn: rng.range(SPAWN_MIN_TICKS, SPAWN_MAX_TICKS),
  };
};

const tickFlash = (flash: Flash | null): Flash | null =>
  flash === null || flash.age + 1 >= FLASH_TICKS ? null : { ...flash, age: flash.age + 1 };

/** One fixed step: the ring turns, dishes age out, lockouts and flashes count down, a dish may appear. */
export const step = (state: SushiState, rng: Rng): SushiState => {
  if (state.winner !== null) return state;
  const aged: SushiState = {
    ...state,
    tick: state.tick + 1,
    rotation: (state.rotation + RING_DEGREES_PER_STEP) % 360,
    dishes: state.dishes
      .map((dish) => ({ ...dish, age: dish.age + 1 }))
      .filter((dish) => dish.age < DISH_LIFE_TICKS),
    locks: {
      p1: Math.max(0, state.locks.p1 - 1),
      p2: Math.max(0, state.locks.p2 - 1),
    },
    flashes: { p1: tickFlash(state.flashes.p1), p2: tickFlash(state.flashes.p2) },
    spawnIn: Math.max(0, state.spawnIn - 1),
  };
  return aged.spawnIn === 0 && aged.dishes.length < MAX_DISHES ? spawn(aged, rng) : aged;
};

export const outcome = (state: SushiState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const legalActions = (state: SushiState, seat: Seat): readonly SushiAction[] => {
  const actions: SushiAction[] = [{ type: "tap", dish: null }];
  for (const dish of state.dishes) {
    actions.push({ type: "tap", dish: dish.id });
  }
  return actions.filter((action) => isLegal(state, seat, action));
};

/** Everything on the ring is public, so a seat's view is the state seen from that seat. */
export const view = (state: SushiState, seat: Seat): SushiView => ({
  you: seat,
  tick: state.tick,
  rotation: state.rotation,
  dishes: state.dishes.map((dish) => {
    const angle = dishAngle(dish, state.rotation);
    const half = halfOf(angle);
    return {
      id: dish.id,
      kind: dish.kind,
      value: DISH_VALUES[dish.kind],
      angle,
      half,
      mine: half === seat,
      age: dish.age,
      left: stepsInHalf(angle),
    };
  }),
  scores: state.scores,
  locks: state.locks,
  flashes: state.flashes,
});
