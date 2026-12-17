import { describe, expect, it } from "vitest";
import { fresh, fullRow, play, randomPosition, sheet } from "./helpers.testkit";
import { core, metadata } from "./index";
import { allRuns, isRun, pressRun, runKey, stretchLengths } from "./rules";

describe("55 bubble nim: metadata and setup", () => {
  it("exports the id, kind and catalog metadata", () => {
    expect(core.id).toBe("55-bubble-nim");
    expect(core.kind).toBe("turn");
    expect(core.match).toEqual({ pointsToWin: 2, maxRounds: 3 });
    expect(core.passDevice).toBeUndefined();
    expect(core.bot).toBeDefined();
    expect(metadata).toEqual({
      id: 55,
      slug: "bubble-nim",
      name: "Bubble Nim",
      arch: "GT",
      minTouchPoints: 1,
      hasBot: true,
    });
  });

  it("starts with 36 unpressed bubbles and the first seat to move", () => {
    const state = fresh("p2");
    expect(state.pressed).toHaveLength(36);
    expect(state.left).toBe(36);
    expect(core.actor(state)).toBe("p2");
    expect(core.outcome(state)).toBeNull();
    expect(stretchLengths(state.pressed)).toEqual([6, 6, 6, 6, 6, 6]);
  });

  it("lists 21 runs per row of a fresh sheet and shows the whole state to both seats", () => {
    const state = fresh();
    expect(core.legalActions?.(state, "p1")).toHaveLength(6 * 21);
    expect(core.view(state, "p2")).toEqual({ ...state, you: "p2" });
    expect(core.score?.(state)).toEqual({ p1: 36, p2: 36 });
  });
});

describe("55 bubble nim: pressing runs", () => {
  it("presses one bubble or a whole row and hands the turn over", () => {
    const one = play([{ row: 0, from: 2, to: 2 }]);
    expect(one.pressed[2]).toBe(true);
    expect(one.left).toBe(35);
    expect(one.turn).toBe("p2");
    expect(one.last).toEqual({ row: 0, from: 2, to: 2, seat: "p1" });
    const row = play([fullRow(3)]);
    expect(row.left).toBe(30);
    expect(stretchLengths(row.pressed)).toEqual([6, 6, 6, 6, 6]);
  });

  it("does not change the state it was given", () => {
    const state = fresh();
    const copy = JSON.stringify(state);
    core.apply(state, "p1", { row: 1, from: 0, to: 3 }, { rng: undefined as never });
    expect(JSON.stringify(state)).toBe(copy);
  });

  it("splits a row at a pressed bubble into separate stretches", () => {
    const state = play([{ row: 0, from: 2, to: 2 }]);
    expect(stretchLengths(state.pressed)).toEqual([2, 3, 6, 6, 6, 6, 6]);
    // no run may span the pressed bubble
    expect(core.isLegal(state, "p2", { row: 0, from: 1, to: 3 })).toBe(false);
    expect(core.isLegal(state, "p2", { row: 0, from: 3, to: 5 })).toBe(true);
    expect(core.isLegal(state, "p2", { row: 0, from: 0, to: 1 })).toBe(true);
  });
});

describe("55 bubble nim: illegal input", () => {
  const state = play([{ row: 0, from: 2, to: 2 }]);
  const bad = [
    { row: 0, from: 2, to: 2 },
    { row: 0, from: 0, to: 6 },
    { row: -1, from: 0, to: 0 },
    { row: 6, from: 0, to: 0 },
    { row: 1, from: 3, to: 1 },
    { row: 1.5, from: 0, to: 1 },
    { row: 1, from: 0, to: Number.NaN },
    { row: "1", from: 0, to: 1 },
  ];
  it.each(bad)("rejects %j", (action) => {
    expect(core.isLegal(state, "p2", action as never)).toBe(false);
    expect(isRun(state.pressed, action as never)).toBe(false);
  });

  it("rejects the wrong seat, null and a missing action", () => {
    expect(core.isLegal(state, "p1", { row: 1, from: 0, to: 0 })).toBe(false);
    expect(core.isLegal(state, "p2", null as never)).toBe(false);
    expect(core.isLegal(state, "p2", undefined as never)).toBe(false);
    expect(runKey({} as never)).toBe("invalid");
  });

  it("throws a clear error when an illegal run is applied", () => {
    expect(() => pressRun(state, "p2", { row: 0, from: 1, to: 3 })).toThrow(/not a run/);
  });
});

describe("55 bubble nim: the round result", () => {
  const lastBubble = sheet(["xxxxxx", "xxxxxx", "xxxxxx", "xxxxxx", "xxxxxx", "xxxxx."], "p1");

  it("makes the seat that presses the last bubble lose", () => {
    const done = core.apply(
      lastBubble,
      "p1",
      { row: 5, from: 5, to: 5 },
      { rng: undefined as never },
    );
    expect(done.left).toBe(0);
    expect(core.outcome(done)).toEqual({ winner: "p2" });
    expect(core.actor(done)).toBeNull();
    expect(core.legalActions?.(done, "p2")).toEqual([]);
    expect(core.isLegal(done, "p2", { row: 5, from: 5, to: 5 })).toBe(false);
  });

  it("makes the seat to move press the last bubble when one is left (the only legal run)", () => {
    expect(allRuns(lastBubble)).toEqual([{ row: 5, from: 5, to: 5 }]);
  });

  it("makes the seat that clears the sheet with a long run lose, whoever started", () => {
    const rows = sheet(["xxxxxx", "xxxxxx", "xxxxxx", "xxxxxx", "xxxxxx", "......"], "p2");
    const done = pressRun(rows, "p2", { row: 5, from: 0, to: 5 });
    expect(core.outcome(done)).toEqual({ winner: "p1" });
  });

  it("never ends in a draw: random games always finish with a winner", () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const end = randomPosition(seed, 200);
      expect(core.outcome(end)?.winner === "p1" || core.outcome(end)?.winner === "p2").toBe(true);
    }
  });
});

describe("55 bubble nim: determinism", () => {
  it("gives the same state for the same seed and the same moves", () => {
    expect(randomPosition(9, 12)).toEqual(randomPosition(9, 12));
    expect(randomPosition(9, 12)).not.toEqual(randomPosition(10, 12));
  });
});
