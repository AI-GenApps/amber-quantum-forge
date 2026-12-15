import { describe, expect, it } from "vitest";
import type { BotLevel } from "../../bot/types";
import { assertBotReport, runBotMatches } from "../../harness";
import { makeRng } from "./helpers.testkit";
import { core, createFlickBot } from "./index";

const run = (p1: BotLevel, p2: BotLevel, matches: number, seed: number) =>
  assertBotReport(
    runBotMatches({
      core,
      makeRng,
      matches,
      seed,
      levels: { p1, p2 },
      seatOneBot: createFlickBot(),
    }),
    { minActionsPerSeat: 2 },
  );

describe("27 flick soccer: medium and hard bots", () => {
  it("plays medium against medium to the end", () => {
    expect(run(2, 2, 5, 20).finished).toBe(5);
  }, 300_000);

  it("plays hard against hard to the end", () => {
    expect(run(3, 3, 3, 30).finished).toBe(3);
  }, 300_000);

  it("lets the hard bot beat the easy one from either seat", () => {
    const first = run(3, 1, 5, 50);
    expect(first.wins.p1).toBeGreaterThan(first.wins.p2);
    const second = run(1, 3, 5, 70);
    expect(second.wins.p2).toBeGreaterThan(second.wins.p1);
  }, 400_000);
});
