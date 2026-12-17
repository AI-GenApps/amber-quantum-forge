import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches } from "../../harness";
import { makeRng } from "./helpers.testkit";
import { core } from "./index";

type Level = 1 | 2 | 3;

const run = (p1: Level, p2: Level, matches: number, seed: number) =>
  assertBotReport(runBotMatches({ core, makeRng, matches, seed, levels: { p1, p2 } }));

describe("45 checkers: stronger bots against bots", () => {
  it("plays medium against medium to the end from both seats", () => {
    expect(run(2, 2, 2, 300).finished).toBe(2);
  }, 300_000);

  it("plays hard against easy from both seats, and hard wins", () => {
    expect(run(3, 1, 1, 400).wins.p1).toBe(1);
    expect(run(1, 3, 1, 500).wins.p2).toBe(1);
  }, 300_000);

  it("plays hard against medium and against hard to the end", () => {
    expect(run(3, 2, 1, 600).finished).toBe(1);
    expect(run(3, 3, 1, 700).finished).toBe(1);
  }, 300_000);
});
