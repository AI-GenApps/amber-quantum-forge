import { PERSONAS } from "@web-games/chess-core";
import { describe, expect, it } from "vitest";
import { fenOf, type fresh, fromFen, makeRng, playSan, randomPosition } from "./helpers.testkit";
import { CHESS_PERSONAS, chessBot, core } from "./index";

const LEVELS = [1, 2, 3] as const;
const viewOf = (state: ReturnType<typeof fresh>) => core.view(state, state.turn);
const sq = (name: string): number =>
  "abcdefgh".indexOf(name[0] as string) + 8 * (Number(name[1]) - 1);

describe("74 chess: bot legality", () => {
  it.each(LEVELS)("level %s only plays legal moves from the opening to the endgame", (level) => {
    for (let seed = 1; seed <= 10; seed += 1) {
      const state = randomPosition(seed, 6 + seed * 9);
      if (core.outcome(state) !== null) continue;
      const action = chessBot.pick(viewOf(state), makeRng(seed), level);
      expect(core.isLegal(state, state.turn, action)).toBe(true);
    }
  });

  it("plays the only legal move at every level", () => {
    // Black king in the corner: the rook covers the 7th rank and the white king guards g7.
    const state = fromFen("7k/R7/5K2/8/8/8/8/8 b - - 0 1");
    expect(state.legal).toHaveLength(1);
    for (const level of LEVELS) {
      const action = chessBot.pick(viewOf(state), makeRng(2), level);
      expect(core.isLegal(state, "p2", action)).toBe(true);
    }
  });

  it("throws a clear message when asked on a finished game", () => {
    const mate = playSan("e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#");
    expect(() => chessBot.pick(viewOf(mate), makeRng(1), 3)).toThrow(/no legal move/);
  });

  it("promotes with a legal promotion piece", () => {
    const state = fromFen("8/P6k/8/8/8/8/8/K7 w - - 0 1");
    for (const level of LEVELS) {
      const action = chessBot.pick(viewOf(state), makeRng(level), level);
      expect(core.isLegal(state, "p1", action)).toBe(true);
    }
  });
});

describe("74 chess: bot behaviour", () => {
  it("maps the levels to the pip, ravi and ingrid personas, deeper each time", () => {
    expect(CHESS_PERSONAS).toEqual({ 1: "pip", 2: "ravi", 3: "ingrid" });
    const depth = (id: string) => PERSONAS.find((p) => p.id === id)?.maxDepth ?? 0;
    expect(depth("pip")).toBeLessThan(depth("ravi"));
    expect(depth("ravi")).toBeLessThan(depth("ingrid"));
  });

  it("medium and hard take a free queen and mate in one", () => {
    const free = fromFen("4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1");
    for (const level of [2, 3] as const) {
      const action = chessBot.pick(viewOf(free), makeRng(3), level);
      expect(action).toMatchObject({ from: sq("d1"), to: sq("d5") });
    }
    const mate = fromFen("6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1");
    for (const level of [2, 3] as const) {
      const action = chessBot.pick(viewOf(mate), makeRng(4), level);
      expect(action).toMatchObject({ from: sq("a1"), to: sq("a8") });
    }
  });

  it("hard finds a back-rank mate when it plays Black, and when Black is seat 1", () => {
    for (const white of ["p1", "p2"] as const) {
      const state = fromFen("r3k3/8/8/8/8/8/5PPP/6K1 b - - 0 1", white);
      expect(state.turn).toBe(white === "p1" ? "p2" : "p1");
      const action = chessBot.pick(viewOf(state), makeRng(1), 3);
      expect(action).toMatchObject({ from: sq("a8"), to: sq("a1") });
    }
  });

  it("the bot does not change the state it reads", () => {
    const state = randomPosition(4, 30);
    const before = fenOf(state);
    chessBot.pick(viewOf(state), makeRng(1), 3);
    expect(fenOf(state)).toBe(before);
  });
});

describe("74 chess: determinism", () => {
  it.each(LEVELS)("level %s gives the same pick for the same position and seed", (level) => {
    const view = viewOf(randomPosition(9, 24));
    const first = chessBot.pick(view, makeRng(5), level);
    expect(chessBot.pick(view, makeRng(5), level)).toEqual(first);
  });

  it("varies its play with the bot's own seed at easy", () => {
    const view = viewOf(randomPosition(2, 16));
    const picks = new Set<string>();
    for (let seed = 1; seed <= 30; seed += 1) {
      picks.add(JSON.stringify(chessBot.pick(view, makeRng(seed), 1)));
    }
    expect(picks.size).toBeGreaterThan(1);
  });
});
