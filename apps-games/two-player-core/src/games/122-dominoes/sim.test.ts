import { describe, expect, it } from "vitest";
import type { BotLevel } from "../../bot/types";
import { assertBotReport, runBotMatches } from "../../harness";
import { makeRng } from "./helpers.testkit";
import { core } from "./index";

const MATCHES = 400;

const run = (p1: BotLevel, p2: BotLevel, seed: number, matches = MATCHES) =>
  assertBotReport(runBotMatches({ core, makeRng, matches, seed, levels: { p1, p2 } }));

/** The stronger level's share of decided matches, over both seats. */
function strength(strong: BotLevel, weak: BotLevel, seed: number) {
  const first = run(strong, weak, seed, MATCHES / 2),
    second = run(weak, strong, seed + 1000, MATCHES / 2);
  const won = first.wins.p1 + second.wins.p2;
  return won / (won + first.wins.p2 + second.wins.p1);
}

describe("122 dominoes: bot against bot", () => {
  it.each([
    [3, 1, 0.6],
    [2, 1, 0.55],
    [3, 2, 0.5],
  ] as const)(
    "level %i beats level %i often enough",
    (strong, weak, least) => {
      expect(strength(strong, weak, strong * 100 + weak)).toBeGreaterThanOrEqual(least);
    },
    600_000,
  );

  it.each([1, 2, 3] as const)("gives neither seat the edge at level %i", (level) => {
    // 400 matches stray past the limit by chance about one seed in sixty; 1600 do not.
    const report = run(level, level, level * 7919, 4 * MATCHES);
    const share = report.wins.p1 / (report.wins.p1 + report.wins.p2);
    expect(Math.abs(share - 0.5)).toBeLessThanOrEqual(0.06);
  }, 600_000);
});
