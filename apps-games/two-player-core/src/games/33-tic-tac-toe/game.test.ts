import { describe, expect, it } from "vitest";
import { createMatchRunner } from "../../match/runner";
import type { Seat } from "../../match/seats";
import { core, LINES, markAt, meta, type TicTacToeState } from "./index";
import { emptyCells, initialState, isCell, lineOf, openTwos, place } from "./rules";

const { createRng } = await import("@web-games/kit");

const start = (firstSeat: Seat = "p1"): TicTacToeState =>
  core.init({ seed: 1, options: {}, rng: createRng(1), firstSeat, mode: "friend", level: null });

const ctx = { rng: createRng(1) };

/** Plays the cells in order, alternating seats from `first`. */
const playCells = (cells: readonly number[], first: Seat = "p1"): TicTacToeState => {
  let state = start(first);
  for (const cell of cells) {
    const seat = state.turn;
    expect(core.isLegal(state, seat, { cell })).toBe(true);
    state = core.apply(state, seat, { cell }, ctx);
  }
  return state;
};

describe("33 tic tac toe: metadata", () => {
  it("describes the game", () => {
    expect(meta).toEqual({
      id: 33,
      slug: "tic-tac-toe",
      name: "Tic Tac Toe",
      arch: "GT",
      minTouchPoints: 1,
      hasBot: true,
    });
    expect(core.id).toBe("33-tic-tac-toe");
    expect(core.kind).toBe("turn");
    expect(core.bot).toBeDefined();
    expect(core.match).toEqual({ pointsToWin: 3, maxRounds: 5 });
    expect(core.passDevice).toBeUndefined();
  });
});

describe("33 tic tac toe: rules", () => {
  it("starts empty with the first seat to move", () => {
    const state = start("p2");
    expect(state.board.cells).toEqual(Array.from({ length: 9 }, () => null));
    expect(core.actor(state)).toBe("p2");
    expect(core.outcome(state)).toBeNull();
    expect(core.legalActions?.(state, "p2")).toHaveLength(9);
  });

  it("has eight lines", () => {
    expect(LINES).toHaveLength(8);
    expect(new Set(LINES.map((l) => l.join())).size).toBe(8);
  });

  it("alternates seats and places marks", () => {
    const state = playCells([4, 0]);
    expect(markAt(state, 4)).toBe("p1");
    expect(markAt(state, 0)).toBe("p2");
    expect(state.turn).toBe("p1");
    expect(core.actor(state)).toBe("p1");
  });

  it("does not change the state it is given", () => {
    const state = start();
    const frozen = JSON.stringify(state);
    core.apply(state, "p1", { cell: 3 }, ctx);
    expect(JSON.stringify(state)).toBe(frozen);
  });

  it.each([
    ["row", [0, 3, 1, 4, 2], [0, 1, 2]],
    ["column", [0, 1, 3, 2, 6], [0, 3, 6]],
    ["diagonal", [0, 1, 4, 2, 8], [0, 4, 8]],
    ["anti-diagonal", [2, 0, 4, 1, 6], [2, 4, 6]],
  ])("the first seat wins with a %s", (_name, cells, line) => {
    const state = playCells(cells);
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(state.line).toEqual(line);
    expect(core.actor(state)).toBeNull();
  });

  it("the second mover can win, whichever seat starts", () => {
    const second = playCells([0, 3, 1, 4, 8, 5]);
    expect(core.outcome(second)).toEqual({ winner: "p2" });
    expect(second.line).toEqual([3, 4, 5]);
    const swapped = playCells([0, 3, 1, 4, 8, 5], "p2");
    expect(core.outcome(swapped)).toEqual({ winner: "p1" });
  });

  it("a win on the ninth mark is a win, not a draw", () => {
    // p1 ends on 0 4 8 with the board full.
    const state = playCells([2, 1, 7, 3, 0, 5, 4, 6, 8]);
    expect(emptyCells(state.board)).toHaveLength(0);
    expect(core.outcome(state)).toEqual({ winner: "p1" });
  });

  it("a full board with no line is a draw", () => {
    const full = playCells([0, 1, 2, 4, 3, 6, 5, 8, 7]);
    expect(full.winner).toBe("draw");
    expect(core.outcome(full)).toEqual({ winner: "draw" });
    expect(full.line).toBeNull();
    expect(core.legalActions?.(full, "p1")).toEqual([]);
  });

  it("a draw can be reached with p2 starting", () => {
    const full = playCells([0, 1, 2, 4, 3, 6, 5, 8, 7], "p2");
    expect(core.outcome(full)).toEqual({ winner: "draw" });
  });
});

describe("33 tic tac toe: illegal input", () => {
  it("refuses the seat that is not on turn", () => {
    expect(core.isLegal(start(), "p2", { cell: 0 })).toBe(false);
  });

  it("refuses a taken cell", () => {
    const state = playCells([4]);
    expect(core.isLegal(state, "p2", { cell: 4 })).toBe(false);
    expect(() => place(state, "p2", { cell: 4 })).toThrow(/cannot take a mark/);
  });

  it("refuses cells off the board and values that are not cells", () => {
    const state = start();
    for (const cell of [-1, 9, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(core.isLegal(state, "p1", { cell })).toBe(false);
      expect(isCell(cell)).toBe(false);
    }
    expect(core.isLegal(state, "p1", { cell: "3" as unknown as number })).toBe(false);
    expect(core.isLegal(state, "p1", {} as { cell: number })).toBe(false);
    expect(core.isLegal(state, "p1", null as unknown as { cell: number })).toBe(false);
    expect(() => place(state, "p1", { cell: 12 })).toThrow(RangeError);
  });

  it("refuses every move once the round is decided", () => {
    const won = playCells([0, 3, 1, 4, 2]);
    for (let cell = 0; cell < 9; cell += 1) {
      expect(core.isLegal(won, "p2", { cell })).toBe(false);
      expect(core.isLegal(won, "p1", { cell })).toBe(false);
    }
    expect(() => place(won, "p2", { cell: 8 })).toThrow(RangeError);
  });

  it("the runner drops illegal submissions and keeps the round going", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng: createRng });
    runner.begin();
    while (runner.state().match.phase !== "playing") runner.tick();
    const first = runner.state().match.firstSeat;
    const second: Seat = first === "p1" ? "p2" : "p1";
    expect(runner.submit(second, { cell: 0 })).toBe(false);
    expect(runner.submit(first, { cell: 0 })).toBe(true);
    expect(runner.submit(second, { cell: 0 })).toBe(false);
    expect(runner.submit(second, { cell: 9 })).toBe(false);
    expect(runner.submit(second, { cell: 1 })).toBe(true);
  });
});

describe("33 tic tac toe: view, helpers and determinism", () => {
  it("shows both seats the same board plus who they are", () => {
    const state = playCells([4]);
    expect(core.view(state, "p1")).toMatchObject({ you: "p1", turn: "p2", board: state.board });
    expect(core.view(state, "p2")).toMatchObject({ you: "p2", turn: "p2" });
  });

  it("counts open threats", () => {
    const state = playCells([0, 4, 1]);
    expect(openTwos(state.board, "p1")).toBe(1);
    expect(openTwos(state.board, "p2")).toBe(0);
    expect(lineOf(state.board, "p1")).toBeNull();
    expect(initialState("p1").turn).toBe("p1");
  });

  it("is deterministic: the same seed and inputs give the same match", () => {
    const run = () => {
      const runner = createMatchRunner({
        core,
        seed: 21,
        mode: "bot",
        level: 2,
        makeRng: createRng,
      });
      runner.begin();
      for (let i = 0; i < 4000 && runner.state().match.phase !== "match-end"; i += 1) {
        const { game, match } = runner.state();
        if (match.phase === "playing" && game && core.actor(game) === "p1") {
          const cells = core.legalActions?.(game, "p1") ?? [];
          runner.submit("p1", cells[i % cells.length] as { cell: number });
        }
        runner.tick();
      }
      return { log: runner.log(), match: runner.state().match };
    };
    const a = run();
    expect(a.match.phase).toBe("match-end");
    expect(a).toEqual(run());
  });
});
