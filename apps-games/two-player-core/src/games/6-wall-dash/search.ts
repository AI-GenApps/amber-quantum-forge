import type { SearchModel } from "../../bot/minimax";
import { GRID_WIN_SCORE, type GridView } from "../../kits/grid";
import { otherSeat, type Seat } from "../../match/seats";
import { wallCandidates } from "./candidates";
import { goalRow, masksOf, routeLength } from "./geometry";
import { pawnMoves } from "./moves";
import { play, routeOf } from "./rules";
import type { WallDashAction, WallDashState } from "./types";

export type WallDashView = GridView<WallDashState>;

export interface SearchSetting {
  /** A wall must add at least this many steps to the rival's route to be searched. */
  readonly minGain: number;
  /** Walls kept per position, best first. */
  readonly maxWalls: number;
  /** A rival this close to its goal row may be slowed by a wall that adds only one step. */
  readonly urgentRoute: number;
  /** Value of one wall still in hand, in the same units as `STEP` (10 per step of route). */
  readonly wallValue: number;
}

export const WALLS_KEPT = 12;

/** Value of one step of route difference. */
const STEP = 10;

/** Larger is better for `seat`: route difference, walls in hand, and a lead in the race. */
export const evaluate = (state: WallDashState, seat: Seat, wallValue: number): number => {
  const rival = otherSeat(seat);
  const own = routeOf(state, seat);
  const theirs = routeOf(state, rival);
  const lead = theirs - own;
  const race = lead > 0 || (lead === 0 && state.turn === seat) ? 4 : 0;
  return (
    STEP * lead +
    wallValue * state.wallsLeft[seat] -
    wallValue * 0.7 * state.wallsLeft[rival] +
    race
  );
};

/** Pawn moves and the best walls, one list ordered best first so alpha-beta cuts early. */
export const prunedActions = (state: WallDashState, setting: SearchSetting): WallDashAction[] => {
  if (state.winner !== null) return [];
  const seat = state.turn;
  const masks = masksOf(state.walls);
  const base = routeLength(masks, state.pawns[seat], goalRow(seat));
  const scored: [number, WallDashAction][] = pawnMoves(state, seat).map((to) => [
    STEP * (base - routeLength(masks, to, goalRow(seat))) + 0.5,
    { kind: "move", to },
  ]);
  for (const c of wallCandidates(
    state,
    seat,
    setting.minGain,
    setting.maxWalls,
    setting.urgentRoute,
  )) {
    scored.push([STEP * (c.rivalGain - c.ownLoss), c.action]);
  }
  return scored.sort((a, b) => b[0] - a[0]).map(([, action]) => action);
};

/** The search model of one bot level: the real rules, a pruned move list, a route-based value. */
export const createWallDashModel = (
  setting: SearchSetting,
): SearchModel<WallDashView, WallDashAction> => ({
  seatOf: (view) => view.you,
  turnOf: (view) => view.turn,
  actions: (view) => prunedActions(view, setting),
  play: (view, action) => ({ ...play(view, view.turn, action), you: view.you }),
  terminal: (view, seat) => {
    if (view.winner === null) return null;
    if (view.winner === "draw") return 0;
    return view.winner === seat ? GRID_WIN_SCORE : -GRID_WIN_SCORE;
  },
  evaluate: (view, seat) => evaluate(view, seat, setting.wallValue),
});
