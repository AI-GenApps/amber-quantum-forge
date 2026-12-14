import { LINE_BOXES } from "./geometry";
import { openLines, type Sim, undrawn } from "./sim";

/** Lines left at or below which the hard bot solves the game exactly. */
export const SOLVE_LINES = 16;

const UNKNOWN = 127;

/**
 * Exact value of every undrawn line for the seat to move: boxes it will win minus boxes the
 * rival wins, with best play from both. Needs at most `SOLVE_LINES` undrawn lines: the value of
 * a position depends only on which lines are drawn, so it is memoised over the 2^n subsets.
 */
export const solveLines = (sim: Sim): ReadonlyMap<number, number> => {
  const lines = undrawn(sim);
  if (lines.length > SOLVE_LINES) {
    throw new RangeError(
      `dots and boxes: ${lines.length} lines left, the exact solve stops at ${SOLVE_LINES}`,
    );
  }
  const local = new Map(lines.map((line, index) => [line, index]));
  // `needs[k]`: for each box line k borders, the other lines of that box that must already be drawn.
  const needs: number[][] = lines.map((line) =>
    (LINE_BOXES[line] ?? []).map((box) =>
      openLines(sim, box)
        .filter((other) => other !== line)
        .reduce((mask, other) => mask | (1 << (local.get(other) ?? 0)), 0),
    ),
  );
  const full = (1 << lines.length) - 1;
  const memo = new Int8Array(1 << lines.length).fill(UNKNOWN);

  const play = (mask: number, k: number): number => {
    const completed = (needs[k] ?? []).filter((need) => (mask & need) === need).length;
    const next = value(mask | (1 << k));
    return completed > 0 ? completed + next : -next;
  };

  const value = (mask: number): number => {
    if (mask === full) return 0;
    const known = memo[mask] ?? UNKNOWN;
    if (known !== UNKNOWN) return known;
    let best = Number.NEGATIVE_INFINITY;
    for (let k = 0; k < lines.length; k += 1) {
      if (mask & (1 << k)) continue;
      best = Math.max(best, play(mask, k));
    }
    memo[mask] = best;
    return best;
  };

  return new Map(lines.map((line, k) => [line, play(0, k)]));
};
