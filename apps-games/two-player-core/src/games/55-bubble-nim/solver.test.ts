import { describe, expect, it } from "vitest";
import { makeRng, randomPosition } from "./helpers.testkit";
import { COLUMNS, type NimState, ROWS, stretchLengths } from "./rules";
import { isWinning, leavesLoss, solvedPositions } from "./solver";

/** Independent brute force over the raw row bitmasks (no multiset reduction). */
const brute = (rows: number, columns: number) => {
  const memo = new Map<string, boolean>();
  const win = (masks: readonly number[]): boolean => {
    if (masks.every((mask) => mask === (1 << columns) - 1)) return true;
    const key = [...masks].sort((a, b) => a - b).join(",");
    const known = memo.get(key);
    if (known !== undefined) return known;
    let result = false;
    for (let row = 0; row < rows && !result; row += 1) {
      for (let from = 0; from < columns && !result; from += 1) {
        let run = 0;
        for (let to = from; to < columns; to += 1) {
          if ((masks[row] ?? 0) & (1 << to)) break;
          run |= 1 << to;
          const next = masks.map((mask, index) => (index === row ? mask | run : mask));
          if (!win(next)) {
            result = true;
            break;
          }
        }
      }
    }
    memo.set(key, result);
    return result;
  };
  return win;
};

const lengthsOf = (masks: readonly number[], columns: number): number[] => {
  const lengths: number[] = [];
  for (const mask of masks) {
    let run = 0;
    for (let column = 0; column < columns; column += 1) {
      if (mask & (1 << column)) {
        if (run) lengths.push(run);
        run = 0;
      } else run += 1;
    }
    if (run) lengths.push(run);
  }
  return lengths;
};

describe("55 bubble nim: the exact solver", () => {
  it("knows the small cases of the misere game", () => {
    expect(isWinning([])).toBe(true);
    expect(isWinning([1])).toBe(false); // forced to press the last bubble
    expect(isWinning([2])).toBe(true); // press one, leave the last
    expect(isWinning([1, 1])).toBe(true);
    expect(isWinning([1, 1, 1])).toBe(false);
    expect(leavesLoss([1])).toBe(true);
  });

  it("agrees with a brute force over every row mask on small sheets", () => {
    for (const [rows, columns] of [
      [3, 3],
      [2, 6],
      [3, 4],
      [4, 3],
    ] as const) {
      const win = brute(rows, columns);
      const full = (1 << columns) - 1;
      const masks: number[][] = [[]];
      for (let row = 0; row < rows; row += 1) {
        const grown: number[][] = [];
        for (const prefix of masks) for (let m = 0; m <= full; m += 1) grown.push([...prefix, m]);
        masks.splice(0, masks.length, ...grown);
      }
      for (const position of masks) {
        expect(isWinning(lengthsOf(position, columns))).toBe(win(position));
      }
    }
  });

  it("agrees with a brute force over the full 6 by 6 sheet, every reachable position included", () => {
    // Brute force on real row masks. Rows are only canonicalised by their own stretch lengths, a
    // symmetry of one row, so the game tree below is searched move by move and not through the solver.
    const form = (mask: number): string => lengthsOf([mask], COLUMNS).sort().join(".");
    const memo = new Map<string, { win: boolean; lengths: number[] }>();
    const key = (masks: readonly number[]): string => masks.map(form).sort().join("|");
    const full = (1 << COLUMNS) - 1;
    const win = (masks: readonly number[]): boolean => {
      if (masks.every((mask) => mask === full)) return true;
      const id = key(masks);
      const known = memo.get(id);
      if (known) return known.win;
      let result = false;
      for (let row = 0; row < masks.length && !result; row += 1) {
        for (let from = 0; from < COLUMNS && !result; from += 1) {
          let run = 0;
          for (let to = from; to < COLUMNS && !result; to += 1) {
            if ((masks[row] ?? 0) & (1 << to)) break;
            run |= 1 << to;
            if (!win(masks.map((mask, index) => (index === row ? mask | run : mask))))
              result = true;
          }
        }
      }
      memo.set(id, { win: result, lengths: lengthsOf(masks, COLUMNS) });
      return result;
    };
    const start = Array.from({ length: ROWS }, () => 0);
    const startWins = win(start);
    expect(memo.size).toBeGreaterThan(1000);
    for (const { win: expected, lengths } of memo.values()) {
      expect(isWinning(lengths)).toBe(expected);
    }
    expect(isWinning(stretchLengths(Array.from({ length: 36 }, () => false)))).toBe(startWins);
  });

  it("agrees with the brute force on random mid-game positions of the sheet", () => {
    const win = brute(ROWS, COLUMNS);
    const fromState = (state: NimState): number[] =>
      Array.from({ length: ROWS }, (_, row) =>
        state.pressed
          .slice(row * COLUMNS, (row + 1) * COLUMNS)
          .reduce((mask, pressed, column) => (pressed ? mask | (1 << column) : mask), 0),
      );
    let checked = 0;
    for (let seed = 1; seed <= 60; seed += 1) {
      const state = randomPosition(seed, 18 + (seed % 12));
      if (state.left === 0 || state.left > 14) continue;
      expect(isWinning(stretchLengths(state.pressed))).toBe(win(fromState(state)));
      checked += 1;
    }
    expect(checked).toBeGreaterThan(5);
  });

  it("memoises: the solved set stays small", () => {
    isWinning([6, 6, 6, 6, 6, 6]);
    expect(solvedPositions()).toBeLessThan(40_000);
    expect(makeRng(1).next()).toBeLessThan(1);
  });
});
