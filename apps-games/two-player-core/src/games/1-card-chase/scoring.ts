import { otherSeat, type Seat } from "../../match/seats";
import { CASTLE, isOnRing, LANE_START, RING, squareOf } from "./board";
import { distinctCards, unseenCounts } from "./cards";
import { applyMove, type MoveAction, type Pawns, targetOf } from "./moves";
import type { ChaseView } from "./state";

/** Weights of the move scorer; the bot levels share them and differ in how they judge danger. */
export const WEIGHTS = {
  castle: 60,
  lane: 35,
  launchFirst: 30,
  launchMore: 12,
  bump: 40,
  bumpProgress: 1.2,
  gain: 2,
  /** Medium: penalty for each rival pawn that sits 1 to 12 squares behind the landing square. */
  nearRival: 6,
  nearReach: 12,
  /** Hard: penalty is the chance of a bump times this plus the pawn's progress. */
  riskBase: 30,
  riskProgress: 2.5,
  /** Hard: value of leaving a pawn on a distance the next card can finish, times that card's chance. */
  finish: 40,
} as const;

const rivalsBehind = (pawns: Pawns, seat: Seat, square: number): number => {
  const rival = otherSeat(seat);
  return pawns[rival].filter((q) => {
    if (!isOnRing(q)) return false;
    const gap = (((square - squareOf(rival, q)) % RING) + RING) % RING;
    return gap >= 1 && gap <= WEIGHTS.nearReach;
  }).length;
};

/** Chance that the rival's next card bumps a pawn standing on ring `square`, from the public counts. */
export const bumpRisk = (view: ChaseView, pawns: Pawns, square: number): number => {
  const rival = otherSeat(view.you);
  const counts = unseenCounts(view.discard, view.phase === "move" ? view.shown : null);
  let total = 0;
  let hits = 0;
  for (const card of distinctCards()) {
    const copies = counts.get(card.kind === "step" ? `s${card.steps}` : card.kind) ?? 0;
    total += copies;
    const bumps = pawns[rival].some((_, pawn) => {
      const target = targetOf(pawns, rival, pawn, card);
      return target !== null && isOnRing(target) && squareOf(rival, target) === square;
    });
    if (bumps) hits += copies;
  }
  return total === 0 ? 0 : hits / total;
};

/** Value of an action for the bot's seat: larger is better. `careful` adds the hard bot's risk model. */
export const scoreAction = (view: ChaseView, action: MoveAction, careful: boolean): number => {
  const seat = view.you;
  const rival = otherSeat(seat);
  const card = view.shown;
  if (card === null) throw new RangeError("card chase bot: no card shown");
  const result = applyMove(view.pawns, seat, card, action);
  if (action.type === "swap") {
    const rivalAfter = result.pawns[rival][action.rival] ?? 0;
    const rivalBefore = view.pawns[rival][action.rival] ?? 0;
    return WEIGHTS.gain * (result.to - result.from) - WEIGHTS.gain * (rivalAfter - rivalBefore);
  }
  const { from, to } = result;
  let score = WEIGHTS.gain * (to - from);
  if (to === CASTLE) score += WEIGHTS.castle;
  else if (to >= LANE_START && from < LANE_START) score += WEIGHTS.lane;
  if (from === 0) {
    const onRing = view.pawns[seat].some(isOnRing);
    score += onRing ? WEIGHTS.launchMore : WEIGHTS.launchFirst;
  }
  if (result.bumped !== null) {
    score += WEIGHTS.bump + WEIGHTS.bumpProgress * (view.pawns[rival][result.bumped] ?? 0);
  }
  if (careful) score += WEIGHTS.finish * finishChance(view, result.pawns);
  if (!isOnRing(to)) return score;
  const square = squareOf(seat, to);
  if (!careful) return score - WEIGHTS.nearRival * rivalsBehind(result.pawns, seat, square);
  return (
    score - bumpRisk(view, result.pawns, square) * (WEIGHTS.riskBase + WEIGHTS.riskProgress * to)
  );
};

/** True when this move reaches the castle or bumps a rival; used by the easy bot. */
export const isStrongMove = (view: ChaseView, action: MoveAction): boolean => {
  if (view.shown === null) return false;
  const result = applyMove(view.pawns, view.you, view.shown, action);
  return result.to === CASTLE || result.bumped !== null;
};

/**
 * Hard bot only: the chance that the next card finishes some pawn exactly, after `action`. A pawn
 * left 1 to 12 from the castle at a distance no card can cover (4, 7, 9, 11) waits longer, so
 * the bot prefers to leave pawns on distances the deck still holds.
 */
export const finishChance = (view: ChaseView, pawns: Pawns): number => {
  const counts = unseenCounts(view.discard, view.phase === "move" ? view.shown : null);
  let total = 0;
  for (const copies of counts.values()) total += copies;
  if (total === 0) return 0;
  const waiting = new Set(pawns[view.you].map((p) => CASTLE - p));
  let hits = 0;
  for (const distance of waiting) hits += counts.get(`s${distance}`) ?? 0;
  return hits / total;
};
