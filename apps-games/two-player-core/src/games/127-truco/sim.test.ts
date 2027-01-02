import { describe, expect, it } from "vitest";
import type { BotLevel } from "../../bot/types";
import { assertBotReport, runBotMatches } from "../../harness";
import { makeRng } from "./helpers.testkit";
import { core } from "./index";
import type { Rules } from "./sets";

/** Enough to hold each limit; hard bots take longer, so their pairs play fewer. */
const games = (...levels: BotLevel[]) => (levels.includes(3) ? 200 : 300);
/** A seat's share of equal levels swings more than a strength gap, so it needs more matches. */
const EVEN: Record<BotLevel, number> = { 1: 800, 2: 800, 3: 300 };

const run = (rules: Rules, p1: BotLevel, p2: BotLevel, seed: number, matches: number) =>
  assertBotReport(
    runBotMatches({ core, makeRng, matches, seed, levels: { p1, p2 }, gameOptions: { rules } }),
  );

/** The stronger level's share of decided matches, over both seats. */
function strength(rules: Rules, strong: BotLevel, weak: BotLevel, seed: number) {
  const half = games(strong, weak) / 2;
  const first = run(rules, strong, weak, seed, half),
    second = run(rules, weak, strong, seed + 1000, half);
  const won = first.wins.p1 + second.wins.p2;
  return won / (won + first.wins.p2 + second.wins.p1);
}

describe.each(["ar", "br"] as const)("127 truco %s: bot against bot", (rules) => {
  it.each([
    [3, 1, 0.6],
    [2, 1, 0.55],
    [3, 2, 0.5],
  ] as const)(
    "level %i beats level %i often enough",
    (strong, weak, least) => {
      expect(strength(rules, strong, weak, strong * 100 + weak)).toBeGreaterThanOrEqual(least);
    },
    600_000,
  );

  it.each([1, 2, 3] as const)("gives neither seat the edge at level %i", (level) => {
    const report = run(rules, level, level, level * 7919, EVEN[level]);
    const share = report.wins.p1 / (report.wins.p1 + report.wins.p2);
    expect(Math.abs(share - 0.5)).toBeLessThanOrEqual(0.06);
  }, 600_000);
});
