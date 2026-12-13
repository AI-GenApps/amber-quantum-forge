import { describe, expect, it } from "vitest";
import { moveToUci, Searcher } from "../src/index";
import { TACTICS_SUITE } from "./fixtures/tactics";
import { mirrorFen } from "./helpers";

const mirrorMove = (move: string): string =>
  [...move]
    .map((char, index) => (index % 2 === 1 && /\d/.test(char) ? String(9 - Number(char)) : char))
    .join("");

interface Case {
  name: string;
  fen: string;
  moves: readonly string[];
}

// Only the listed positions count towards the 30; the colour-flipped replays are an extra check
// that the engine has no colour bias.
const flipped: Case[] = TACTICS_SUITE.map((entry) => ({
  name: `${entry.name} (colours flipped)`,
  fen: mirrorFen(entry.fen),
  moves: entry.moves.map(mirrorMove),
}));

const bestMoveAt = (searcher: Searcher, fen: string, depth: number): string => {
  searcher.newGame();
  expect(searcher.setFen(fen), fen).toBeNull();
  return moveToUci(searcher.searchSync({ depth }).bestMove, false);
};

const solve = (cases: readonly Case[], depth: number): string[] => {
  const searcher = new Searcher(16);
  const failed: string[] = [];
  for (const entry of cases) {
    const move = bestMoveAt(searcher, entry.fen, depth);
    if (!entry.moves.includes(move))
      failed.push(`${entry.name}: played ${move}, wanted ${entry.moves.join("/")}`);
  }
  return failed;
};

describe("tactics suite", () => {
  it("has at least 30 distinct positions of its own, without counting colour flips", () => {
    expect(TACTICS_SUITE.length).toBeGreaterThanOrEqual(30);
    expect(new Set(TACTICS_SUITE.map((entry) => entry.fen)).size).toBe(TACTICS_SUITE.length);
    expect(new Set(TACTICS_SUITE.map((entry) => entry.name)).size).toBe(TACTICS_SUITE.length);
  });

  it("has at least 13 entries beyond the original 17, each with the idea written down", () => {
    const described = TACTICS_SUITE.filter((entry) => entry.why && entry.kind);
    expect(described.length).toBeGreaterThanOrEqual(13);
    for (const entry of described) expect(entry.why?.length ?? 0).toBeGreaterThan(40);
  });

  it("has at least 15 entries that a depth-1 search does not solve, and the flag is true", () => {
    const deep = TACTICS_SUITE.filter((entry) => entry.deep);
    expect(deep.length).toBeGreaterThanOrEqual(15);
    const searcher = new Searcher(8);
    const solvedAtOne = deep.filter((entry) =>
      entry.moves.includes(bestMoveAt(searcher, entry.fen, 1)),
    );
    expect(solvedAtOne.map((entry) => entry.name)).toEqual([]);
  });

  it("solves at least 80 percent of the positions within depth 12", () => {
    const failed = solve(TACTICS_SUITE, 12);
    const solved = TACTICS_SUITE.length - failed.length;
    console.log(
      `tactics solved ${solved}/${TACTICS_SUITE.length}${failed.length ? `\n${failed.join("\n")}` : ""}`,
    );
    expect(solved / TACTICS_SUITE.length, `unsolved:\n${failed.join("\n")}`).toBeGreaterThanOrEqual(
      0.8,
    );
  });

  it("also solves at least 80 percent of the colour-flipped replays", () => {
    const failed = solve(flipped, 12);
    const solved = flipped.length - failed.length;
    console.log(
      `tactics (flipped) solved ${solved}/${flipped.length}${failed.length ? `\n${failed.join("\n")}` : ""}`,
    );
    expect(solved / flipped.length, `unsolved:\n${failed.join("\n")}`).toBeGreaterThanOrEqual(0.8);
  });
});
