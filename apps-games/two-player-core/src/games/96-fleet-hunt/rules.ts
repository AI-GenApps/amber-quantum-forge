import { otherSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import { cleanFleet, fleetError, shipCells, sunkShips } from "./ships";
import {
  CELLS,
  type FireAction,
  type FleetAction,
  type FleetHuntAction,
  type FleetHuntState,
  type FleetHuntView,
  type Shot,
  type ShotResult,
} from "./types";

export const initialState = ({ firstSeat }: InitContext): FleetHuntState => ({
  turn: firstSeat,
  phase: "placement",
  fleets: { p1: null, p2: null },
  shots: { p1: [], p2: [] },
  winner: null,
  last: null,
});

const firedCells = (state: FleetHuntState, seat: Seat): Set<number> =>
  new Set(state.shots[seat].map((shot) => shot.cell));

/** Cells `seat` has not fired at yet, in index order. */
export const unfiredCells = (state: FleetHuntState, seat: Seat): number[] => {
  const fired = firedCells(state, seat);
  return Array.from({ length: CELLS }, (_, cell) => cell).filter((cell) => !fired.has(cell));
};

/** Why `action` is not legal for `seat`, or null when it is. Used by `isLegal` and for clear errors. */
export const actionError = (
  state: FleetHuntState,
  seat: Seat,
  action: FleetHuntAction,
): string | null => {
  if (state.winner !== null) return "the round is over";
  if (seat !== state.turn) return "it is not this seat's turn";
  if (typeof action !== "object" || action === null) return "not an action";
  if (state.phase === "placement") {
    return action.kind === "fleet" ? fleetError(action.ships) : "place the fleet first";
  }
  if (action.kind !== "fire") return "the fleets are placed, fire a shot";
  const cell = action.cell;
  if (!Number.isInteger(cell) || cell < 0 || cell >= CELLS) return "that cell is not on the grid";
  return firedCells(state, seat).has(cell) ? "that cell was already fired at" : null;
};

export const isLegal = (state: FleetHuntState, seat: Seat, action: FleetHuntAction): boolean =>
  actionError(state, seat, action) === null;

const place = (state: FleetHuntState, seat: Seat, action: FleetAction): FleetHuntState => {
  const fleets = { ...state.fleets, [seat]: cleanFleet(action.ships) };
  const next = otherSeat(seat);
  const both = fleets.p1 !== null && fleets.p2 !== null;
  // The seat that placed first fires first.
  return both
    ? { ...state, fleets, phase: "shooting", turn: next }
    : { ...state, fleets, turn: next };
};

const fire = (state: FleetHuntState, seat: Seat, action: FireAction): FleetHuntState => {
  const rival = otherSeat(seat);
  const fleet = state.fleets[rival] ?? [];
  const hitShip = fleet.find((ship) => shipCells(ship).includes(action.cell));
  const fired = firedCells(state, seat).add(action.cell);
  const sunk = hitShip !== undefined && sunkShips([hitShip], fired).length === 1;
  const result: ShotResult = hitShip === undefined ? "miss" : sunk ? "sunk" : "hit";
  const shot: Shot = { cell: action.cell, result };
  const won = sunkShips(fleet, fired).length === fleet.length;
  return {
    ...state,
    shots: { ...state.shots, [seat]: [...state.shots[seat], shot] },
    winner: won ? seat : null,
    turn: won ? seat : rival,
    last: { seat, shot },
  };
};

export const apply = (
  state: FleetHuntState,
  seat: Seat,
  action: FleetHuntAction,
): FleetHuntState => {
  const error = actionError(state, seat, action);
  if (error !== null) throw new Error(`fleet hunt: ${error}`);
  return action.kind === "fleet" ? place(state, seat, action) : fire(state, seat, action);
};

export const outcome = (state: FleetHuntState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

/** In-round standing: ships each seat has sunk. */
export const sunkCount = (state: FleetHuntState): Record<Seat, number> => ({
  p1: sunkShips(state.fleets.p2 ?? [], firedCells(state, "p1")).length,
  p2: sunkShips(state.fleets.p1 ?? [], firedCells(state, "p2")).length,
});

/** Rival shots at `seat`'s grid, answered against its own fleet. */
const incomingShots = (state: FleetHuntState, seat: Seat): readonly Shot[] =>
  state.shots[otherSeat(seat)];

/** What `seat` may see. The rival's fleet is only ever shown as the ships `seat` has sunk. */
export const view = (state: FleetHuntState, seat: Seat): FleetHuntView => {
  const rival = otherSeat(seat);
  const rivalFleet = state.fleets[rival] ?? [];
  return {
    you: seat,
    turn: state.turn,
    phase: state.phase,
    winner: state.winner,
    placed: { p1: state.fleets.p1 !== null, p2: state.fleets.p2 !== null },
    fleet: state.fleets[seat],
    incoming: incomingShots(state, seat),
    shots: state.shots[seat],
    sunk: sunkShips(rivalFleet, firedCells(state, seat)),
    last: state.last,
  };
};
