import type { GridGameSpec } from "../../kits/grid";
import { otherSeat, type Seat } from "../../match/seats";
import { cellY, goalRow, masksOf, routeLength, startCell } from "./geometry";
import { canPlaceWall, legalWalls, pawnMoves } from "./moves";
import {
  type EndReason,
  STALL_TURNS,
  WALLS_PER_SEAT,
  type WallDashAction,
  type WallDashState,
} from "./types";

export const initialState = (firstSeat: Seat): WallDashState => ({
  turn: firstSeat,
  pawns: { p1: startCell("p1"), p2: startCell("p2") },
  walls: [],
  wallsLeft: { p1: WALLS_PER_SEAT, p2: WALLS_PER_SEAT },
  turns: { p1: 0, p2: 0 },
  winner: null,
  endedBy: null,
  last: null,
});

/** The pawn route of `seat` to its goal row, in steps (walls counted, the rival pawn ignored). */
export const routeOf = (state: WallDashState, seat: Seat): number =>
  routeLength(masksOf(state.walls), state.pawns[seat], goalRow(seat));

/** Every legal action: pawn destinations, then wall placements. Empty off turn or after the end. */
export const legalActions = (state: WallDashState, seat: Seat): WallDashAction[] => {
  if (state.winner !== null || state.turn !== seat) return [];
  return [
    ...pawnMoves(state, seat).map((to): WallDashAction => ({ kind: "move", to })),
    ...legalWalls(state, seat),
  ];
};

/** Cheap legality check for one action (does not list every wall). Rejects malformed input. */
export const isLegalAction = (
  state: WallDashState,
  seat: Seat,
  action: WallDashAction,
): boolean => {
  if (
    state.winner !== null ||
    state.turn !== seat ||
    typeof action !== "object" ||
    action === null
  ) {
    return false;
  }
  if (action.kind === "move") return pawnMoves(state, seat).includes(action.to);
  return action.kind === "wall" && canPlaceWall(state, seat, action);
};

const finish = (
  state: WallDashState,
  winner: Seat | "draw",
  endedBy: EndReason,
): WallDashState => ({
  ...state,
  winner,
  endedBy,
});

/** The stall guard: the shorter route wins, equal routes are a drawn round. */
const stallResult = (state: WallDashState): Seat | "draw" => {
  const a = routeOf(state, "p1");
  const b = routeOf(state, "p2");
  return a === b ? "draw" : a < b ? "p1" : "p2";
};

export const play = (state: WallDashState, seat: Seat, action: WallDashAction): WallDashState => {
  const turns = { ...state.turns, [seat]: state.turns[seat] + 1 };
  const last = { seat, action };
  let next: WallDashState;
  if (action.kind === "move") {
    next = { ...state, pawns: { ...state.pawns, [seat]: action.to }, turns, last };
    if (cellY(action.to) === goalRow(seat)) return finish(next, seat, "goal");
  } else {
    const wall = { orient: action.orient, row: action.row, col: action.col, seat };
    next = {
      ...state,
      walls: [...state.walls, wall],
      wallsLeft: { ...state.wallsLeft, [seat]: state.wallsLeft[seat] - 1 },
      turns,
      last,
    };
  }
  if (turns.p1 + turns.p2 >= 2 * STALL_TURNS) return finish(next, stallResult(next), "stall");
  return { ...next, turn: otherSeat(seat) };
};

export const wallDashSpec: GridGameSpec<WallDashState, WallDashAction> = {
  id: "6-wall-dash",
  match: { pointsToWin: 1, maxRounds: 1 },
  botThinkTicks: { 1: 42, 2: 54, 3: 66 },
  init: ({ firstSeat }) => initialState(firstSeat),
  legalActions,
  play,
  result: (state) => state.winner,
};
