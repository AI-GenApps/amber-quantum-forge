import type { Seat } from "../../match/seats";
import { core, type FleetHuntAction, type FleetHuntState, type Ship } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const cell = (row: number, col: number): number => row * 8 + col;

export const fresh = (firstSeat: Seat = "p1", seed = 1): FleetHuntState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat, mode: "friend", level: null });

export const ship = (row: number, col: number, length: number, horizontal: boolean): Ship => ({
  row,
  col,
  length,
  horizontal,
});

/** Fleet A: cells row 0 cols 0-3, row 2 cols 0-2, col 7 rows 0-2, row 5 cols 4-5. */
export const fleetA = (): Ship[] => [
  ship(0, 0, 4, true),
  ship(2, 0, 3, true),
  ship(0, 7, 3, false),
  ship(5, 4, 2, true),
];

/** Fleet B: cells col 0 rows 4-7, col 2 rows 4-6, row 7 cols 4-6, row 0 cols 5-6. */
export const fleetB = (): Ship[] => [
  ship(4, 0, 4, false),
  ship(4, 2, 3, false),
  ship(7, 4, 3, true),
  ship(0, 5, 2, true),
];

export const fleetCells = (fleet: readonly Ship[]): number[] =>
  fleet.flatMap((s) =>
    Array.from({ length: s.length }, (_, i) =>
      s.horizontal ? cell(s.row, s.col + i) : cell(s.row + i, s.col),
    ),
  );

export const act = (state: FleetHuntState, action: FleetHuntAction): FleetHuntState =>
  core.apply(state, state.turn, action, { rng: createRng(0) });

export const fireAt = (state: FleetHuntState, at: number): FleetHuntState =>
  act(state, { kind: "fire", cell: at });

/** Both seats place (the first seat first); shooting starts with the seat that placed first. */
export const placed = (
  first: Seat = "p1",
  mine: readonly Ship[] = fleetA(),
  theirs: readonly Ship[] = fleetB(),
): FleetHuntState => {
  const state = act(fresh(first), { kind: "fleet", ships: mine });
  return act(state, { kind: "fleet", ships: theirs });
};

/** A cell the other seat's fleet does not cover, to make a guaranteed miss. */
export const waterOf = (fleet: readonly Ship[]): number[] => {
  const covered = new Set(fleetCells(fleet));
  return Array.from({ length: 64 }, (_, i) => i).filter((i) => !covered.has(i));
};

export const deepFreeze = <T>(value: T): T => {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const inner of Object.values(value)) deepFreeze(inner);
  }
  return value;
};

/** Plays random shots (and random fleets) until `shots` shots have been fired or the round ends. */
export const randomPosition = (seed: number, shots: number): FleetHuntState => {
  const rng = createRng(seed);
  let state = fresh(seed % 2 === 0 ? "p1" : "p2", seed);
  for (let i = 0; i < 2; i += 1) {
    const action = core.bot?.pick(core.view(state, state.turn), rng, 1);
    if (!action) throw new Error("no placement");
    state = core.apply(state, state.turn, action, { rng });
  }
  for (let i = 0; i < shots && core.outcome(state) === null; i += 1) {
    const options = core.legalActions?.(state, state.turn) ?? [];
    state = core.apply(state, state.turn, rng.pick(options), { rng });
  }
  return state;
};
