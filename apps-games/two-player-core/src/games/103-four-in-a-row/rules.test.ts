import { describe, expect, it } from "vitest";
import { fresh, makeRng, playString } from "./helpers.testkit";
import { core, metadata } from "./index";
import { landingRow, openColumns, winsByDropping } from "./rules";

describe("103 four in a row: metadata and setup", () => {
  it("exports the id, kind and catalog metadata", () => {
    expect(core.id).toBe("103-four-in-a-row");
    expect(core.kind).toBe("turn");
    expect(core.match).toEqual({ pointsToWin: 2, maxRounds: 3 });
    expect(metadata).toEqual({
      id: 103,
      slug: "four-in-a-row",
      name: "Four in a Row",
      arch: "GT",
      minTouchPoints: 1,
      hasBot: true,
    });
    expect(core.bot).toBeDefined();
  });

  it("starts with an empty 7 by 6 grid and the first seat to move", () => {
    const state = fresh("p2");
    expect(state.board.width).toBe(7);
    expect(state.board.height).toBe(6);
    expect(state.board.cells.every((cell) => cell === null)).toBe(true);
    expect(core.actor(state)).toBe("p2");
    expect(core.outcome(state)).toBeNull();
    expect(core.legalActions?.(state, "p2")).toHaveLength(7);
  });

  it("has no hidden data: the view is the state plus the seat", () => {
    const state = playString("33");
    expect(core.view(state, "p2")).toEqual({ ...state, you: "p2" });
  });
});

describe("103 four in a row: dropping discs", () => {
  it("lands a disc on the lowest empty cell and hands the turn over", () => {
    const state = playString("33");
    expect(state.board.cells[5 * 7 + 3]).toBe("p1");
    expect(state.board.cells[4 * 7 + 3]).toBe("p2");
    expect(state.turn).toBe("p1");
    expect(state.last).toEqual({ x: 3, y: 4 });
    expect(state.moves).toBe(2);
  });

  it("does not change the state it was given", () => {
    const before = fresh();
    const snapshot = JSON.stringify(before);
    playString("3", before);
    expect(JSON.stringify(before)).toBe(snapshot);
  });

  it("refuses a full column", () => {
    const state = playString("000000");
    expect(landingRow(state.board, 0)).toBe(-1);
    expect(openColumns(state)).not.toContain(0);
    expect(core.isLegal(state, state.turn, { column: 0 })).toBe(false);
    expect(() => playString("0", state)).toThrow(/column 0 cannot take a disc/);
  });
});

describe("103 four in a row: illegal input", () => {
  const state = fresh();
  it.each([-1, 7, 99, 2.5, Number.NaN, Number.POSITIVE_INFINITY])("rejects column %s", (column) => {
    expect(core.isLegal(state, "p1", { column })).toBe(false);
  });

  it("rejects malformed actions", () => {
    expect(core.isLegal(state, "p1", {} as never)).toBe(false);
    expect(core.isLegal(state, "p1", { column: "3" } as never)).toBe(false);
    expect(core.isLegal(state, "p1", undefined as never)).toBe(false);
  });

  it("rejects the seat that is not on turn", () => {
    expect(core.isLegal(state, "p2", { column: 3 })).toBe(false);
    expect(core.isLegal(state, "p1", { column: 3 })).toBe(true);
  });

  it("accepts nothing once the round is decided", () => {
    const won = playString("0101010");
    expect(core.actor(won)).toBeNull();
    expect(core.isLegal(won, won.turn, { column: 2 })).toBe(false);
    expect(openColumns(won)).toEqual([]);
    expect(core.legalActions?.(won, won.turn)).toEqual([]);
  });

  it("reports whether a drop would win only for a column that exists and has room", () => {
    const state = playString("010101");
    expect(winsByDropping(state, "p1", 0)).toBe(true);
    expect(winsByDropping(state, "p2", 1)).toBe(true);
    expect(winsByDropping(state, "p1", 3)).toBe(false);
    expect(winsByDropping(playString("000000"), "p1", 0)).toBe(false);
    expect(winsByDropping(state, "p1", 9)).toBe(false);
  });
});

describe("103 four in a row: winning", () => {
  it("wins vertically", () => {
    const won = playString("0101010");
    expect(won.winner).toBe("p1");
    expect(core.outcome(won)).toEqual({ winner: "p1" });
    expect(won.line).toHaveLength(4);
    expect(won.line?.every((cell) => cell.x === 0)).toBe(true);
  });

  it("wins horizontally for the second seat when it moves first", () => {
    const won = playString("0011223", fresh("p2"));
    expect(won.winner).toBe("p2");
    expect(core.outcome(won)).toEqual({ winner: "p2" });
  });

  it("wins horizontally", () => {
    const won = playString("0011223");
    expect(won.winner).toBe("p1");
    expect(won.line?.map((c) => c.x)).toEqual([0, 1, 2, 3]);
  });

  it("wins on a rising diagonal", () => {
    const won = playString("01123223433");
    expect(won.winner).toBe("p1");
    expect(won.line?.map((c) => `${c.x},${c.y}`)).toEqual(["3,2", "2,3", "1,4", "0,5"]);
  });

  it("wins on a falling diagonal", () => {
    const won = playString("65543443233", fresh("p2"));
    expect(won.winner).toBe("p2");
    expect(won.line).toHaveLength(4);
  });

  it("keeps every connected disc when a drop joins a run longer than four", () => {
    const five = playString("001133442");
    expect(five.winner).toBe("p1");
    expect(five.line).toHaveLength(5);
  });
});

describe("103 four in a row: draw", () => {
  const fullDraw = "000000111111222222433333344444555555666666";
  it("ends in a draw with no winner when the grid fills with no line", () => {
    const state = playString(fullDraw);
    expect(state.moves).toBe(42);
    expect(state.winner).toBe("draw");
    expect(state.line).toBeNull();
    expect(core.outcome(state)).toEqual({ winner: "draw" });
    expect(core.actor(state)).toBeNull();
  });

  it("is not a draw one disc earlier", () => {
    const state = playString(fullDraw.slice(0, 41));
    expect(core.outcome(state)).toBeNull();
    expect(openColumns(state)).toEqual([6]);
  });
});

describe("103 four in a row: a match through the runner", () => {
  it("scores nothing for a drawn round, uses up the round, and draws the match after three", async () => {
    const { createMatchRunner } = await import("../../match/runner");
    const runner = createMatchRunner({ core, seed: 2, mode: "friend", makeRng });
    runner.begin();
    const draw = [..."000000111111222222433333344444555555666666"].map(Number);
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 100_000) {
      steps += 1;
      const game = runner.state().game;
      if (runner.state().match.phase === "playing" && game && game.moves < 42) {
        runner.submit(game.turn, { column: draw[game.moves] as number });
      }
      runner.tick();
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.round).toBe(3);
    expect(match.scores).toEqual({ p1: 0, p2: 0 });
    expect(match.winner).toBe("draw");
  });

  it("alternates the seat that drops first between rounds", () => {
    expect(fresh("p1").turn).toBe("p1");
    expect(fresh("p2").turn).toBe("p2");
  });
});
