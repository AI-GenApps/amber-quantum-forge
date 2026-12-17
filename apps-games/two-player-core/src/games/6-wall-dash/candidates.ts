import { otherSeat, type Seat } from "../../match/seats";
import { edgeKey, goalRow, masksOf, routeLength, routePath, wallEdges, withWall } from "./geometry";
import { fittingWalls } from "./moves";
import { UNREACHABLE, type WallAction, type WallDashState } from "./types";

/** A wall worth considering, with what it does to both routes. */
export interface WallCandidate {
  readonly action: WallAction;
  /** Steps added to the rival's route. */
  readonly rivalGain: number;
  /** Steps added to the bot's own route. */
  readonly ownLoss: number;
}

/**
 * Walls that touch the rival's current shortest route, best first: the rival's added steps minus
 * the bot's own. Walls that add fewer than `minGain` rival steps (one step when the rival is within
 * `urgentRoute` steps of its goal), or cut off a pawn, are dropped.
 */
export const wallCandidates = (
  state: WallDashState,
  seat: Seat,
  minGain: number,
  limit: number,
  urgentRoute = 0,
): WallCandidate[] => {
  if (state.wallsLeft[seat] === 0) return [];
  const rival = otherSeat(seat);
  const masks = masksOf(state.walls);
  const path = routePath(masks, state.pawns[rival], goalRow(rival));
  if (path === null) return [];
  const onRoute = new Set<number>();
  for (let i = 1; i < path.length; i += 1)
    onRoute.add(edgeKey(path[i - 1] as number, path[i] as number));
  const rivalBase = path.length - 1;
  const ownPath = routePath(masks, state.pawns[seat], goalRow(seat));
  if (ownPath === null) return [];
  const ownRoute = new Set<number>();
  for (let i = 1; i < ownPath.length; i += 1)
    ownRoute.add(edgeKey(ownPath[i - 1] as number, ownPath[i] as number));
  const ownBase = ownPath.length - 1;
  // A rival about to arrive may be slowed by any wall that costs it a step.
  const needed = rivalBase <= urgentRoute ? Math.min(minGain, 1) : minGain;
  const found: WallCandidate[] = [];
  for (const action of fittingWalls(state)) {
    if (
      !wallEdges(action.orient, action.row, action.col).some(([a, b]) => onRoute.has(edgeKey(a, b)))
    )
      continue;
    const next = withWall(masks, action.orient, action.row, action.col);
    const rivalNew = routeLength(next, state.pawns[rival], goalRow(rival));
    const ownNew = routeLength(next, state.pawns[seat], goalRow(seat));
    if (rivalNew >= UNREACHABLE || ownNew >= UNREACHABLE) continue;
    if (rivalNew - rivalBase < needed) continue;
    found.push({ action, rivalGain: rivalNew - rivalBase, ownLoss: ownNew - ownBase });
  }
  found.sort((a, b) => b.rivalGain - b.ownLoss - (a.rivalGain - a.ownLoss));
  return found.slice(0, limit);
};
