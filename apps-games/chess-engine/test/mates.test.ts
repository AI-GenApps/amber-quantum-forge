import { describe, expect, it } from "vitest";
import { formatScore, moveToUci, Searcher } from "../src/index";
import { MATE_SUITE } from "./fixtures/mates";
import { mirrorFen } from "./helpers";

const mirrorMove = (move: string): string =>
  [...move]
    .map((char, index) => (index % 2 === 1 && /\d/.test(char) ? String(9 - Number(char)) : char))
    .join("");

const solve = (fen: string, depth: number) => {
  const searcher = new Searcher(8);
  expect(searcher.setFen(fen)).toBeNull();
  const lines: string[] = [];
  const result = searcher.searchSync(
    { depth },
    { onInfo: (info) => lines.push(formatScore(info.score)) },
  );
  return {
    result,
    move: moveToUci(result.bestMove, false),
    lastScore: lines[lines.length - 1] ?? "",
  };
};

describe("mate suite", () => {
  it("has at least 20 positions covering mate in 1 to 4", () => {
    expect(MATE_SUITE.length).toBeGreaterThanOrEqual(20);
    for (const n of [1, 2, 3, 4]) expect(MATE_SUITE.some((c) => c.mate === n)).toBe(true);
  });

  it.each(MATE_SUITE)("finds $name (mate in $mate) with the right sign and distance", (entry) => {
    const { move, lastScore } = solve(entry.fen, 2 * entry.mate + 6);
    expect(entry.moves).toContain(move);
    expect(lastScore).toBe(`mate ${entry.mate}`);
  });

  it.each(MATE_SUITE)("finds the colour-flipped $name (mate in $mate)", (entry) => {
    const { move, lastScore } = solve(mirrorFen(entry.fen), 2 * entry.mate + 6);
    expect(entry.moves.map(mirrorMove)).toContain(move);
    expect(lastScore).toBe(`mate ${entry.mate}`);
  });

  it("reports a negative mate score for the side that is being mated", () => {
    let checked = 0;
    for (const entry of MATE_SUITE.filter((c) => c.mate >= 2).slice(0, 12)) {
      const searcher = new Searcher(8);
      searcher.setFen(entry.fen);
      expect(searcher.playUci(entry.moves[0] as string)).toBe(true);
      const result = searcher.searchSync({ depth: 2 * entry.mate + 4 });
      expect(formatScore(result.score)).toBe(`mate -${entry.mate - 1}`);
      checked++;
    }
    expect(checked).toBeGreaterThanOrEqual(8);
  });
});
