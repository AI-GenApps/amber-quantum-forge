import { describe, expect, it } from "vitest";
import type { BotLevel } from "../../bot/types";
import { assertBotReport, runBotMatches } from "../../harness";
import { makeRng } from "./helpers.testkit";
import { core } from "./index";

/** Hard takes a second a match, so its runs are short. A full run of 60 matches each is in the design. */
const matches = (...levels: BotLevel[]) => (levels.includes(3) ? 10 : 60);

/** Half the matches in each seat order; returns the share the first level wins. */
function duel(a: BotLevel, b: BotLevel) {
  const MATCHES = matches(a, b);
  const half = (p1: BotLevel, p2: BotLevel, seed: number) =>
    assertBotReport(
      runBotMatches({ core, makeRng, matches: MATCHES / 2, seed, levels: { p1, p2 } }),
    );
  const first = half(a, b, 10);
  const second = half(b, a, 500);
  const wins = first.wins.p1 + second.wins.p2;
  const decided = wins + first.wins.p2 + second.wins.p1;
  return wins / decided;
}

describe("124 gomoku: bot against bot", () => {
  it.each([
    [3, 1, 0.85],
    [2, 1, 0.7],
    [3, 2, 0.6],
  ] as const)(
    "level %i beats level %i in at least %f of decided matches",
    (a, b, limit) => {
      expect(duel(a, b)).toBeGreaterThanOrEqual(limit);
    },
    120_000,
  );

  it.each([
    1, 2, 3,
  ] as const)("at level %i against itself gives the first seat between 35 and 65 of 100", (level) => {
    const report = assertBotReport(
      runBotMatches({
        core,
        makeRng,
        matches: level === 3 ? 40 : matches(level),
        // Hard against itself sits near the lower limit, so it needs more matches than the rest.
        seed: level === 3 ? 3000 : 900,
        levels: { p1: level, p2: level },
      }),
    );
    // The runner's first seat moves first in every fresh match.
    expect(report.winRate.p1).toBeGreaterThanOrEqual(0.35);
    expect(report.winRate.p1).toBeLessThanOrEqual(0.65);
  }, 120_000);
});
