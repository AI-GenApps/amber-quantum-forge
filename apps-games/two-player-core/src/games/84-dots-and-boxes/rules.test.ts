import { describe, expect, it } from "vitest";
import { BOX_LINES, LINE_BOXES } from "./geometry";
import { draw, fresh, makeRng, randomPosition } from "./helpers.testkit";
import { core, metadata } from "./index";
import { capturingLines, openSides, safeLines, undrawnLines } from "./rules";

const rng = () => ({ rng: makeRng(0) });

describe("84 dots and boxes: geometry", () => {
  it("has 60 lines, 25 boxes and four lines around every box", () => {
    expect(BOX_LINES).toHaveLength(25);
    for (const lines of BOX_LINES) expect(new Set(lines).size).toBe(4);
    expect(LINE_BOXES).toHaveLength(60);
    expect(LINE_BOXES.filter((boxes) => boxes.length === 1)).toHaveLength(20);
    expect(LINE_BOXES.filter((boxes) => boxes.length === 2)).toHaveLength(40);
  });

  it("numbers horizontals first, then verticals, row-major", () => {
    expect(BOX_LINES[0]).toEqual([0, 5, 30, 31]);
    expect(BOX_LINES[24]).toEqual([24, 29, 58, 59]);
    expect(BOX_LINES[1]).toEqual([1, 6, 31, 32]);
  });
});

describe("84 dots and boxes: setup", () => {
  it("has the catalog metadata and one round per match", () => {
    expect(metadata).toEqual({
      id: 84,
      slug: "dots-and-boxes",
      name: "Dots and Boxes",
      arch: "GT",
      minTouchPoints: 1,
      hasBot: true,
    });
    expect(core.id).toBe("84-dots-and-boxes");
    expect(core.kind).toBe("turn");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.bot).toBeDefined();
  });

  it("starts empty with 60 legal lines for the first seat only", () => {
    const state = fresh("p2");
    expect(state.turn).toBe("p2");
    expect(core.actor(state)).toBe("p2");
    expect(core.legalActions?.(state, "p2")).toHaveLength(60);
    expect(core.legalActions?.(state, "p1")).toEqual([]);
    expect(state.score).toEqual({ p1: 0, p2: 0 });
    expect(undrawnLines(state)).toHaveLength(60);
    expect(safeLines(state)).toHaveLength(60);
    expect(capturingLines(state)).toEqual([]);
  });
});

describe("84 dots and boxes: drawing lines and boxes", () => {
  it("hands the turn over after a line that completes nothing", () => {
    const next = draw([0]);
    expect(next.lines[0]).toBe("p1");
    expect(next.turn).toBe("p2");
    expect(next.last).toBe(0);
    expect(next.drawn).toBe(1);
    expect(next.sides[0]).toBe(1);
    expect(next.completed).toEqual([]);
  });

  it("gives a completed box to the drawer, who moves again", () => {
    const state = draw([0, 30, 31]);
    expect(state.sides[0]).toBe(3);
    expect(capturingLines(state)).toEqual([5]);
    expect(openSides(state, 0)).toEqual([5]);
    expect(safeLines(state)).not.toContain(5);
    const done = core.apply(state, "p2", { line: 5 }, rng());
    expect(done.owners[0]).toBe("p2");
    expect(done.score).toEqual({ p1: 0, p2: 1 });
    expect(done.turn).toBe("p2");
    expect(done.completed).toEqual([0]);
    expect(done.sides[5]).toBe(1);
  });

  it("gives two boxes for one line and keeps the turn", () => {
    // Boxes 0 and 1 share line 31; draw their other sides first.
    const state = draw([0, 5, 30, 1, 6, 32]);
    expect(state.turn).toBe("p1");
    expect(capturingLines(state)).toEqual([31]);
    const done = core.apply(state, "p1", { line: 31 }, rng());
    expect(done.completed).toEqual([0, 1]);
    expect(done.score).toEqual({ p1: 2, p2: 0 });
    expect(done.turn).toBe("p1");
    expect(done.owners.slice(0, 2)).toEqual(["p1", "p1"]);
  });

  it("does not change the state it was given", () => {
    const state = draw([0, 30, 31]);
    const copy = JSON.stringify(state);
    core.apply(state, "p2", { line: 5 }, rng());
    expect(JSON.stringify(state)).toBe(copy);
  });
});

describe("84 dots and boxes: illegal input", () => {
  it("rejects drawn, out-of-range and malformed lines", () => {
    const state = draw([7]);
    for (const line of [7, -1, 60, 99, 2.5, Number.NaN]) {
      expect(core.isLegal(state, "p2", { line })).toBe(false);
    }
    expect(core.isLegal(state, "p2", { line: "3" as unknown as number })).toBe(false);
    expect(core.isLegal(state, "p2", null as unknown as { line: number })).toBe(false);
    expect(core.isLegal(state, "p2", undefined as unknown as { line: number })).toBe(false);
    expect(core.isLegal(state, "p2", { line: 8 })).toBe(true);
  });

  it("rejects the seat that is not to move", () => {
    expect(core.isLegal(fresh(), "p2", { line: 3 })).toBe(false);
  });

  it("throws a clear error when apply gets an illegal line", () => {
    const state = draw([7]);
    expect(() => core.apply(state, "p2", { line: 7 }, rng())).toThrow(/cannot draw line 7/);
    expect(() => core.apply(state, "p1", { line: 8 }, rng())).toThrow(/p1 cannot draw/);
    expect(() => core.apply(state, "p2", { line: 60 }, rng())).toThrow(/line 60/);
  });
});

describe("84 dots and boxes: the end of the round", () => {
  it("ends after 60 lines with the seat that owns more of the 25 boxes winning", () => {
    const winners = new Set<string>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const state = randomPosition(seed, 100);
      expect(state.drawn).toBe(60);
      expect(state.score.p1 + state.score.p2).toBe(25);
      expect(state.owners.every((owner) => owner !== null)).toBe(true);
      expect(state.sides.every((sides) => sides === 4)).toBe(true);
      const outcome = core.outcome(state);
      expect(outcome?.winner).toBe(state.score.p1 >= 13 ? "p1" : "p2");
      expect(core.actor(state)).toBeNull();
      expect(core.legalActions?.(state, state.turn)).toEqual([]);
      expect(core.isLegal(state, state.turn, { line: 0 })).toBe(false);
      winners.add(outcome?.winner as string);
    }
    expect([...winners].sort()).toEqual(["p1", "p2"]);
  });

  it("cannot end in a draw, and refuses a line once it is over", () => {
    const state = randomPosition(3, 100);
    expect(core.outcome(state)?.winner).not.toBe("draw");
    expect(() => core.apply(state, state.turn, { line: 0 }, rng())).toThrow(/cannot draw/);
    expect(core.score?.(state)).toEqual(state.score);
  });
});

describe("84 dots and boxes: view and determinism", () => {
  it("gives both seats the same view plus who they are", () => {
    const state = draw([0, 30, 31]);
    const a = core.view(state, "p1");
    const b = core.view(state, "p2");
    expect(a.you).toBe("p1");
    expect({ ...a, you: "p2" }).toEqual(b);
  });

  it("replays to the same position from the same seed and inputs", () => {
    expect(randomPosition(7, 30)).toEqual(randomPosition(7, 30));
    expect(randomPosition(8, 30)).not.toEqual(randomPosition(7, 30));
  });
});
