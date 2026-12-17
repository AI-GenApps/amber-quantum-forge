import { describe, expect, it } from "vitest";
import { evaluateBloom } from "./evaluate";
import { board, fresh, makeRng, randomPosition } from "./helpers.testkit";
import { core } from "./index";

const LEVELS = [1, 2, 3] as const;
const rng = { rng: undefined as never };
const viewOf = (state: ReturnType<typeof fresh>) => core.view(state, state.turn);
const bot = () => core.bot as NonNullable<typeof core.bot>;

describe("64 dot bloom: bot legality", () => {
  it.each(LEVELS)("level %s only taps cells its seat owns", (level) => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const state = randomPosition(seed, 2 + (seed % 7) * 5);
      if (core.outcome(state) !== null) continue;
      const action = bot().pick(viewOf(state), makeRng(seed), level);
      expect(action).not.toBeNull();
      expect(core.isLegal(state, state.turn, action as { cell: number })).toBe(true);
    }
  });

  it("taps the only own cell when there is one, at every level", () => {
    for (const level of LEVELS) {
      expect(bot().pick(viewOf(fresh("p1")), makeRng(3), level)).toEqual({ cell: 17 });
      expect(bot().pick(viewOf(fresh("p2")), makeRng(3), level)).toEqual({ cell: 7 });
    }
  });

  it("throws a clear message when its seat owns no cell", () => {
    const none = board([".....", ".....", "..3..", ".....", "....."], "p2");
    expect(() => bot().pick(viewOf(none), makeRng(1), 3)).toThrow(/no legal action/);
  });
});

describe("64 dot bloom: bot play", () => {
  // Red can wipe Blue out (tap 7 bursts into the single blue cell) or tap its other cell.
  const position = board(["..a..", "..3..", ".....", "1....", "....."]);

  it("hard always takes the move that flips the rival's last cell", () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      expect(bot().pick(viewOf(position), makeRng(seed), 3)).toEqual({ cell: 7 });
    }
  });

  it("medium takes it too, except for its one random tap in ten", () => {
    const picks = Array.from({ length: 200 }, (_, seed) =>
      bot().pick(viewOf(position), makeRng(seed + 1), 2),
    );
    const flips = picks.filter((pick) => pick?.cell === 7).length;
    expect(flips).toBeGreaterThan(170);
  });

  it("easy usually flips the most cells and sometimes taps at random", () => {
    const picks = Array.from({ length: 200 }, (_, seed) =>
      bot().pick(viewOf(position), makeRng(seed + 1), 1),
    );
    const flips = picks.filter((pick) => pick?.cell === 7).length;
    expect(flips).toBeGreaterThan(100);
    expect(flips).toBeLessThan(200);
  });

  it("is deterministic for the same seed", () => {
    const view = viewOf(randomPosition(4, 14));
    for (const level of LEVELS) {
      expect(bot().pick(view, makeRng(8), level)).toEqual(bot().pick(view, makeRng(8), level));
    }
  });

  it("does not read or change the full state: it works from a view only", () => {
    const state = randomPosition(6, 12);
    const copy = JSON.stringify(state);
    bot().pick(viewOf(state), makeRng(2), 3);
    expect(JSON.stringify(state)).toBe(copy);
  });
});

describe("64 dot bloom: evaluation", () => {
  it("prefers more cells, then more dots, and is zero-sum", () => {
    const even = board(["1....", ".....", ".....", ".....", "....a"]);
    const ahead = board(["11...", ".....", ".....", ".....", "....a"]);
    const dots = board(["2....", ".....", ".....", ".....", "....a"]);
    expect(evaluateBloom(ahead, "p1")).toBeGreaterThan(evaluateBloom(even, "p1"));
    expect(evaluateBloom(dots, "p1")).toBeGreaterThan(evaluateBloom(even, "p1"));
    expect(evaluateBloom(ahead, "p1")).toBeCloseTo(-evaluateBloom(ahead, "p2"));
    expect(evaluateBloom(fresh(), "p1")).toBeCloseTo(0);
  });

  it("rewards a 3-dot cell next to rival cells and punishes cells next to a rival 3-dot cell", () => {
    const threat = board([".....", ".....", "..3b.", ".....", "....."]);
    const calm = board([".....", ".....", "..2b.", ".....", "....."]);
    expect(evaluateBloom(threat, "p1")).toBeGreaterThan(evaluateBloom(calm, "p1") + 8);
    const exposed = board([".....", ".....", "..1c.", ".....", "....."]);
    const safe = board([".....", ".....", "..1b.", ".....", "....."]);
    expect(evaluateBloom(exposed, "p1")).toBeLessThan(evaluateBloom(safe, "p1") - 10);
  });

  it("likes corners and edges a little", () => {
    const corner = board(["1....", ".....", ".....", ".....", "....a"]);
    const edge = board([".1...", ".....", ".....", ".....", "....a"]);
    const middle = board([".....", ".....", "..1..", ".....", "....a"]);
    expect(evaluateBloom(corner, "p1")).toBeGreaterThan(evaluateBloom(edge, "p1"));
    expect(evaluateBloom(edge, "p1")).toBeGreaterThan(evaluateBloom(middle, "p1"));
  });

  it("leaves the state untouched", () => {
    const state = randomPosition(3, 10);
    const copy = JSON.stringify(state);
    evaluateBloom(state, "p1");
    expect(JSON.stringify(state)).toBe(copy);
    expect(core.apply(fresh(), "p1", { cell: 17 }, rng).waves).toEqual([[17]]);
  });
});
