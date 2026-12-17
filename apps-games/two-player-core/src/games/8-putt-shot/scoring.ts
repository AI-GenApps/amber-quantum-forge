import { otherSeat, type PerSeat, type Seat } from "../../match/seats";
import { KICK_POINTS } from "./constants";
import type { HoleResult, PuttConfig } from "./types";

const both = <T>(pick: (seat: Seat) => T): PerSeat<T> => ({ p1: pick("p1"), p2: pick("p2") });

/** The result of a finished hole from the tries each seat used and whether it holed out. */
export const holeResult = (
  config: PuttConfig,
  used: PerSeat<number>,
  holed: PerSeat<boolean>,
): HoleResult => {
  const strokes = both((s) => (holed[s] ? used[s] : config.missStrokes));
  const points = both((seat) => {
    if (config.scoring === "kick-points") {
      return holed[seat] ? (KICK_POINTS[used[seat] - 1] ?? 0) : 0;
    }
    return strokes[seat] < strokes[otherSeat(seat)] ? 1 : 0;
  });
  return { used, holed, strokes, points };
};

/** What a seat gained on a hole, larger is better (fewest strokes for the strokes game). */
export const holeValue = (config: PuttConfig, result: HoleResult, seat: Seat): number =>
  config.scoring === "strokes" ? -result.strokes[seat] : result.points[seat];

const compare = (a: number, b: number): Seat | null => (a === b ? null : a > b ? "p1" : "p2");

const totalValue = (config: PuttConfig, history: readonly HoleResult[], seat: Seat): number =>
  history.reduce((sum, hole) => sum + holeValue(config, hole, seat), 0);

/** Running totals for display: strokes for the strokes game, points otherwise. */
export const totals = (config: PuttConfig, history: readonly HoleResult[]): PerSeat<number> =>
  both((seat) =>
    history.reduce(
      (sum, hole) => sum + (config.scoring === "strokes" ? hole.strokes[seat] : hole.points[seat]),
      0,
    ),
  );

/**
 * The match result after `history` holes: a winner, "draw", or null while more holes are needed.
 * An early lead ends the match at once; after the match holes the higher total wins; a tie plays
 * sudden-death holes, each won outright, and ends as a draw when they run out.
 */
export const decide = (
  config: PuttConfig,
  history: readonly HoleResult[],
): Seat | "draw" | null => {
  const n = history.length;
  const total = both((seat) => totalValue(config, history, seat));
  if (config.earlyLead > 0 && Math.abs(total.p1 - total.p2) >= config.earlyLead) {
    return total.p1 > total.p2 ? "p1" : "p2";
  }
  if (n < config.matchHoles) return null;
  if (n === config.matchHoles) {
    const leader = compare(total.p1, total.p2);
    if (leader !== null) return leader;
  } else {
    const last = history[n - 1] as HoleResult;
    const winner = compare(holeValue(config, last, "p1"), holeValue(config, last, "p2"));
    if (winner !== null) return winner;
  }
  return n >= config.matchHoles + config.suddenDeath ? "draw" : null;
};
