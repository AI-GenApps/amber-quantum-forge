import { describe, expect, it } from "vitest";
import { nimBot, winningRuns } from "./bot";
import { fresh, makeRng, randomPosition, sheet } from "./helpers.testkit";
import { core } from "./index";
import { stretchLengths } from "./rules";
import { isWinning } from "./solver";

const LEVELS = [1, 2, 3] as const;
const viewOf = (state: ReturnType<typeof fresh>) => core.view(state, state.turn);

describe("55 bubble nim: bot legality", () => {
  it.each(LEVELS)("level %s only picks runs a player could press", (level) => {
    for (let seed = 1; seed <= 25; seed += 1) {
      const state = randomPosition(seed, 2 + (seed % 9) * 4);
      if (core.outcome(state) !== null) continue;
      const action = nimBot.pick(viewOf(state), makeRng(seed), level);
      expect(core.isLegal(state, state.turn, action)).toBe(true);
    }
  });

  it("presses the only bubble left, at every level", () => {
    const state = sheet(["xxxxxx", "xxxxxx", "xxxxxx", "xxxxxx", "xxxxxx", "xxxxx."]);
    for (const level of LEVELS) {
      expect(nimBot.pick(viewOf(state), makeRng(2), level)).toEqual({ row: 5, from: 5, to: 5 });
    }
  });

  it("throws a clear message when asked on an empty sheet", () => {
    const empty = {
      ...fresh(),
      pressed: Array.from({ length: 36 }, () => true),
      left: 0,
      winner: "p1" as const,
    };
    expect(() => nimBot.pick(core.view(empty, "p2"), makeRng(1), 3)).toThrow(/no run to press/);
  });
});

describe("55 bubble nim: bot strength", () => {
  it("hard plays a move that leaves the rival lost whenever one exists", () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const state = randomPosition(seed, 6 + (seed % 10) * 2);
      if (core.outcome(state) !== null) continue;
      const wins = winningRuns(viewOf(state));
      const action = nimBot.pick(viewOf(state), makeRng(seed), 3);
      if (wins.length > 0) {
        expect(wins).toContainEqual(action);
        const next = core.apply(state, state.turn, action, { rng: makeRng(0) });
        expect(isWinning(stretchLengths(next.pressed))).toBe(false);
      }
    }
  });

  it("hard in a lost position keeps the most bubbles in play (a single bubble)", () => {
    // [1, 1, 1] is lost for the mover: any move loses, so the longest game presses one bubble
    const lost = sheet([".x.x.x", "xxxxxx", "xxxxxx", "xxxxxx", "xxxxxx", "xxxxxx"]);
    expect(isWinning(stretchLengths(lost.pressed))).toBe(false);
    const view = viewOf(lost);
    expect(winningRuns(view)).toEqual([]);
    const action = nimBot.pick(view, makeRng(5), 3);
    expect(action.to - action.from).toBe(0);
  });

  it("medium plays the winning move when 12 or fewer bubbles are left (about 85% of turns)", () => {
    const state = sheet(["xxxx..", "xxxxxx", "xxxxxx", "xxxxxx", "xxxxxx", "xxxxxx"]);
    const view = viewOf(state);
    const wins = winningRuns(view);
    expect(wins.length).toBeGreaterThan(0);
    let hits = 0;
    for (let seed = 1; seed <= 200; seed += 1) {
      if (
        wins.some((w) => JSON.stringify(w) === JSON.stringify(nimBot.pick(view, makeRng(seed), 2)))
      )
        hits += 1;
    }
    expect(hits).toBeGreaterThan(150);
  });

  it("medium plays random runs while more than 12 bubbles are left", () => {
    const view = viewOf(fresh());
    const seen = new Set<string>();
    for (let seed = 1; seed <= 60; seed += 1)
      seen.add(JSON.stringify(nimBot.pick(view, makeRng(seed), 2)));
    expect(seen.size).toBeGreaterThan(20);
  });

  it("easy mostly presses short runs and sometimes the winning move", () => {
    const view = viewOf(fresh());
    let short = 0;
    for (let seed = 1; seed <= 300; seed += 1) {
      const a = nimBot.pick(view, makeRng(seed), 1);
      if (a.to - a.from < 3) short += 1;
    }
    expect(short).toBeGreaterThan(190);
    const state = sheet(["xxxx..", "xxxxxx", "xxxxxx", "xxxxxx", "xxxxxx", "xxxxxx"]);
    const wins = winningRuns(viewOf(state));
    let won = 0;
    for (let seed = 1; seed <= 300; seed += 1) {
      const a = nimBot.pick(viewOf(state), makeRng(seed), 1);
      if (wins.some((w) => JSON.stringify(w) === JSON.stringify(a))) won += 1;
    }
    expect(won).toBeGreaterThan(60);
  });

  it("is deterministic for the same seed", () => {
    const view = viewOf(randomPosition(4, 10));
    for (const level of LEVELS) {
      expect(nimBot.pick(view, makeRng(8), level)).toEqual(nimBot.pick(view, makeRng(8), level));
    }
  });
});
