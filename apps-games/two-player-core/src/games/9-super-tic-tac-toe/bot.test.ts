import { describe, expect, it } from "vitest";
import { BOT_LEVELS, type BotLevel } from "../../bot/types";
import { boardWinners } from "./bot";
import { fresh, move, play, withMarks } from "./helpers.testkit";
import { core, evaluateSuper, SUPER_LEVELS } from "./index";
import { legalMoves, type SuperAction, type SuperState } from "./rules";

const { createRng } = await import("@web-games/kit");

const pick = (state: SuperState, level: BotLevel, seed = 1): SuperAction => {
  const action = core.bot?.pick(core.view(state, state.turn), createRng(seed), level);
  if (!action) throw new Error("the bot returned no action");
  return action;
};

describe("9 super tic tac toe: bot", () => {
  it("only picks legal moves at every level on positions of mixed random and bot play", () => {
    for (const level of BOT_LEVELS) {
      for (let seed = 1; seed <= (level === 3 ? 3 : 20); seed += 1) {
        const rng = createRng(seed * 11 + level);
        let state = fresh(seed % 2 === 0 ? "p1" : "p2", seed);
        while (core.outcome(state) === null) {
          const action = pick(state, level, seed + state.moves);
          expect(core.isLegal(state, state.turn, action)).toBe(true);
          const legal = core.legalActions?.(state, state.turn) ?? [];
          const chosen = rng.chance(0.5) ? action : rng.pick(legal);
          state = move(state, chosen.board, chosen.cell);
        }
      }
    }
  });

  it("throws a clear error when asked to move after the round", () => {
    const done = withMarks([], { winner: "p1" });
    for (const level of BOT_LEVELS) {
      expect(() => core.bot?.pick(core.view(done, "p2"), createRng(1), level)).toThrow(
        /no legal move/,
      );
    }
  });

  it("uses the documented depths", () => {
    expect(SUPER_LEVELS[1].depth).toBe(1);
    expect(SUPER_LEVELS[2]).toEqual({ depth: 3, blunder: 0.1 });
    expect(SUPER_LEVELS[3]).toEqual({ depth: 5, blunder: 0 });
  });

  it("easy takes a small-board win most of the time, medium and hard nearly always", () => {
    // p1 has 0 and 1 in board 4 and is forced there: cell 2 wins the small board.
    const state = withMarks(
      [
        [4, 0, "p1"],
        [4, 1, "p1"],
        [4, 3, "p2"],
        [4, 4, "p2"],
      ],
      { turn: "p1", forced: 4 },
    );
    const count = (level: BotLevel, runs: number): number => {
      let wins = 0;
      for (let seed = 1; seed <= runs; seed += 1)
        if (pick(state, level, seed).cell === 2) wins += 1;
      return wins;
    };
    expect(boardWinners(core.view(state, "p1"), legalMoves(state))).toEqual([
      { board: 4, cell: 2 },
    ]);
    expect(count(1, 60)).toBeGreaterThan(40);
    expect(count(2, 30)).toBeGreaterThan(23);
    expect(count(3, 10)).toBe(10);
  });

  it("hard completes a line of boards on the big grid when it can", () => {
    const owners = ["p1", "p1", null, null, null, null, null, null, null] as const;
    const state = withMarks(
      [
        [2, 0, "p1"],
        [2, 1, "p1"],
      ],
      { turn: "p1", forced: 2, owners },
    );
    expect(pick(state, 3)).toEqual({ board: 2, cell: 2 });
  });

  it("hard does not send the rival to a board it wins at once when it can avoid it", () => {
    // p2 has 0 and 1 in board 5, so cell 2 of any board must not be played by p1 if another cell does as well.
    const state = withMarks(
      [
        [5, 0, "p2"],
        [5, 1, "p2"],
        [3, 4, "p1"],
      ],
      { turn: "p1", forced: 3 },
    );
    for (let seed = 1; seed <= 5; seed += 1) {
      expect(pick(state, 3, seed).cell).not.toBe(5);
    }
  });

  it("is deterministic for the same view, level and seed, and varies ties across seeds", () => {
    const state = fresh();
    for (const level of BOT_LEVELS) expect(pick(state, level, 5)).toEqual(pick(state, level, 5));
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const a = pick(state, 1, seed);
      seen.add(`${a.board}:${a.cell}`);
    }
    expect(seen.size).toBeGreaterThan(3);
  });

  it("reads only its own view (no hidden state to leak)", () => {
    const state = play([[4, 4]]);
    expect(core.view(state, "p2").you).toBe("p2");
    expect(pick(state, 2).board).toBe(4);
  });
});

describe("9 super tic tac toe: evaluation", () => {
  it("is zero for the empty position, with a small swing for free choice", () => {
    const start = fresh();
    expect(evaluateSuper(start, "p1")).toBe(-evaluateSuper(start, "p2"));
    expect(evaluateSuper(start, "p1")).toBeGreaterThan(0);
  });

  it("values the centre board above a corner and a corner above an edge", () => {
    const owners = (board: number) =>
      Array.from({ length: 9 }, (_, i) => (i === board ? ("p1" as const) : null));
    const value = (board: number) =>
      evaluateSuper(withMarks([], { owners: owners(board), turn: "p2", forced: 8 }), "p1");
    expect(value(4)).toBeGreaterThan(value(0));
    expect(value(0)).toBeGreaterThan(value(1));
  });

  it("scores an open pair of owned boards and pairs inside a small board", () => {
    const pair = withMarks([], {
      owners: ["p1", "p1", null, null, null, null, null, null, null],
      turn: "p2",
      forced: 5,
    });
    const single = withMarks([], {
      owners: ["p1", null, null, null, null, null, null, null, null],
      turn: "p2",
      forced: 5,
    });
    expect(evaluateSuper(pair, "p1")).toBeGreaterThan(evaluateSuper(single, "p1") + 40);
    expect(evaluateSuper(pair, "p2")).toBeLessThan(evaluateSuper(single, "p2") - 40);
    const rival = withMarks([], {
      owners: ["p2", "p2", null, null, null, null, null, null, null],
      turn: "p1",
      forced: 5,
    });
    expect(evaluateSuper(rival, "p1")).toBeLessThan(0);
    const inside = withMarks(
      [
        [1, 0, "p1"],
        [1, 1, "p1"],
      ],
      { turn: "p2", forced: 5 },
    );
    const lone = withMarks([[1, 0, "p1"]], { turn: "p2", forced: 5 });
    expect(evaluateSuper(inside, "p1")).toBe(evaluateSuper(lone, "p1") + 3);
  });

  it("penalises sending the rival to a board it wins at once", () => {
    const gift = withMarks(
      [
        [5, 0, "p2"],
        [5, 1, "p2"],
      ],
      { turn: "p2", forced: 5 },
    );
    const safe = withMarks(
      [
        [5, 0, "p2"],
        [5, 1, "p2"],
      ],
      { turn: "p2", forced: 4 },
    );
    expect(evaluateSuper(gift, "p1")).toBeLessThan(evaluateSuper(safe, "p1"));
    expect(evaluateSuper(gift, "p2")).toBeGreaterThan(evaluateSuper(safe, "p2"));
  });
});
