import { describe, expect, it } from "vitest";
import type { BotLevel } from "../../bot/types";
import { assertBotReport, runBotMatches } from "../../harness";
import { makeRng } from "./helpers.testkit";
import { core } from "./index";

/** Hard bots take long, so their pairs play fewer matches. */
const MATCHES = 400;
const games = (...levels: BotLevel[]) => (levels.includes(3) ? 120 : MATCHES);

const run = (p1: BotLevel, p2: BotLevel, seed: number, matches = MATCHES) =>
  assertBotReport(runBotMatches({ core, makeRng, matches, seed, levels: { p1, p2 } }));

/** The stronger level's share of decided matches, over both seats. */
function strength(strong: BotLevel, weak: BotLevel, seed: number) {
  const half = games(strong, weak) / 2;
  const first = run(strong, weak, seed, half),
    second = run(weak, strong, seed + 1000, half);
  const won = first.wins.p1 + second.wins.p2;
  return won / (won + first.wins.p2 + second.wins.p1);
}

describe("123 tint twist: bot against bot", () => {
  it.each([
    [3, 1, 0.56],
    [2, 1, 0.53],
    [3, 2, 0.48],
  ] as const)(
    "level %i beats level %i often enough",
    (strong, weak, least) => {
      const share = strength(strong, weak, strong * 100 + weak);
      expect(share).toBeGreaterThanOrEqual(least);
    },
    600_000,
  );

  it.each([1, 2, 3] as const)("gives neither seat the edge at level %i", (level) => {
    const report = run(level, level, level * 7919, games(level));
    const share = report.wins.p1 / (report.wins.p1 + report.wins.p2);
    expect(Math.abs(share - 0.5)).toBeLessThanOrEqual(0.06);
  }, 600_000);
});
