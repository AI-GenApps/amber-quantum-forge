import { describe, expect, it } from "vitest";
import type { BotLevel } from "../../bot/types";
import { assertBotReport, runBotMatches } from "../../harness";
import { makeRng } from "./helpers.testkit";
import { core } from "./index";

const run = (p1: BotLevel, p2: BotLevel, seed: number, matches: number) =>
  assertBotReport(runBotMatches({ core, makeRng, matches, seed, levels: { p1, p2 } }));

describe("128 rummy: bot against bot", () => {
  it.each([
    [3, 1, 0.58],
    [2, 1, 0.53],
    [3, 2, 0.5],
  ] as const)(
    "level %i beats level %i often enough",
    (strong, weak, least) => {
      // 400 matches, the stronger level in each seat for half.
      const first = run(strong, weak, strong * 100 + weak, 200),
        second = run(weak, strong, strong * 100 + weak + 1000, 200);
      const won = first.wins.p1 + second.wins.p2;
      expect(won / (won + first.wins.p2 + second.wins.p1)).toBeGreaterThanOrEqual(least);
    },
    600_000,
  );

  it.each([
    [1, 400],
    [2, 400],
    [3, 200],
  ] as const)(
    "gives neither seat the edge at level %i",
    (level, matches) => {
      const report = run(level, level, level * 7919, matches);
      const share = report.wins.p1 / (report.wins.p1 + report.wins.p2);
      expect(Math.abs(share - 0.5)).toBeLessThanOrEqual(0.06);
    },
    600_000,
  );
});
