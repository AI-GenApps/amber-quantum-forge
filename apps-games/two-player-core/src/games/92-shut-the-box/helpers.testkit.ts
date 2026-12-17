import type { Seat } from "../../match/seats";
import { core, type Dice, type ShutAction, type ShutState } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (firstSeat: Seat = "p1", seed = 1): ShutState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat, mode: "friend", level: null });

export const act = (state: ShutState, seat: Seat, action: ShutAction, seed = 0): ShutState =>
  core.apply(state, seat, action, { rng: createRng(seed) });

/** A state in which `seat` has just rolled `dice` and must shut a matching set. */
export const rolled = (
  state: ShutState,
  dice: Dice,
  open: readonly number[] = state.open[state.turn],
): ShutState => ({
  ...state,
  phase: "shut",
  dice,
  open: { ...state.open, [state.turn]: open },
});

export const deepFreeze = <T>(value: T): T => {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const inner of Object.values(value)) deepFreeze(inner);
  }
  return value;
};

/** Seeds whose first roll (two dice) gives the requested sum, found by search. */
export const seedRolling = (sum: number): number => {
  for (let seed = 0; seed < 5000; seed += 1) {
    const dice = act(fresh("p1"), "p1", { type: "roll" }, seed).dice;
    if (dice && dice[0] + dice[1] === sum) return seed;
  }
  throw new Error(`no seed rolls ${sum}`);
};
