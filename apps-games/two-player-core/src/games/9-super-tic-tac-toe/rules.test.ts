import { describe, expect, it } from "vitest";
import { createMatchRunner } from "../../match/runner";
import { fresh, makeRng, move, play, randomGame, withMarks } from "./helpers.testkit";
import { CELL_COUNT, core, LINES, markAt, meta as metadata } from "./index";
import { legalMoves, lineOf, playableBoards, winningCells } from "./rules";

describe("9 super tic tac toe: metadata and set-up", () => {
  it("describes the game", () => {
    expect(metadata).toEqual({
      id: 9,
      slug: "super-tic-tac-toe",
      name: "Super Tic Tac Toe",
      arch: "GT",
      minTouchPoints: 1,
      hasBot: true,
    });
    expect(core.id).toBe("9-super-tic-tac-toe");
    expect(core.kind).toBe("turn");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.passDevice).toBeUndefined();
    expect(core.bot).toBeDefined();
  });

  it("starts empty, with free choice of all 81 cells for the first seat", () => {
    const state = fresh("p2");
    expect(state.cells).toHaveLength(CELL_COUNT);
    expect(state.cells.every((mark) => mark === null)).toBe(true);
    expect(state.forced).toBeNull();
    expect(core.actor(state)).toBe("p2");
    expect(core.outcome(state)).toBeNull();
    expect(core.legalActions?.(state, "p2")).toHaveLength(81);
    expect(playableBoards(state)).toHaveLength(9);
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
  });

  it("has eight distinct lines", () => {
    expect(new Set(LINES.map((line) => line.join())).size).toBe(8);
  });
});

describe("9 super tic tac toe: where the next mark goes", () => {
  it("sends the rival to the small board matching the cell just played", () => {
    const state = move(fresh(), 3, 4);
    expect(markAt(state, 3, 4)).toBe("p1");
    expect(state.forced).toBe(4);
    expect(state.turn).toBe("p2");
    expect(legalMoves(state)).toHaveLength(9);
    expect(legalMoves(state).every((m) => m.board === 4)).toBe(true);
    expect(state.last).toEqual({ board: 3, cell: 4 });
  });

  it("only offers the open cells of the forced board", () => {
    const state = play([
      [4, 4],
      [4, 0],
      [0, 4],
    ]);
    expect(state.forced).toBe(4);
    expect(legalMoves(state)).toHaveLength(7);
    expect(legalMoves(state).some((m) => m.cell === 4 || m.cell === 0)).toBe(false);
  });

  it("gives free choice of any open cell of any undecided board when sent to a won board", () => {
    const owners = ["p1", null, null, null, null, null, null, null, null] as const;
    const state = withMarks([[7, 3, "p2"]], { turn: "p1", forced: 7, owners });
    const next = move(state, 7, 0);
    expect(next.forced).toBeNull();
    const free = legalMoves(next);
    expect(free.some((m) => m.board === 0)).toBe(false);
    expect(new Set(free.map((m) => m.board)).size).toBe(8);
    expect(free).toHaveLength(8 * 9 - 2);
    expect(core.isLegal(next, "p2", { board: 5, cell: 5 })).toBe(true);
  });

  it("gives free choice when sent to a full board nobody won", () => {
    const owners = [null, null, null, null, null, null, null, null, null].map((_, i) =>
      i === 8 ? ("none" as const) : null,
    );
    const state = withMarks([], { turn: "p1", forced: 3, owners });
    const next = move(state, 3, 8);
    expect(next.forced).toBeNull();
    expect(legalMoves(next).some((m) => m.board === 8)).toBe(false);
  });
});

describe("9 super tic tac toe: small boards", () => {
  it("awards a small board to the seat that completes a line in it", () => {
    const state = withMarks(
      [
        [2, 0, "p1"],
        [2, 1, "p1"],
      ],
      { turn: "p1", forced: 2 },
    );
    const next = move(state, 2, 2);
    expect(next.owners[2]).toBe("p1");
    expect(core.score?.(next)).toEqual({ p1: 1, p2: 0 });
    expect(next.forced).toBeNull(); // sent to the board it just won: free choice
    expect(next.turn).toBe("p2");
    expect(core.outcome(next)).toBeNull();
  });

  it("does not let a decided board take another mark", () => {
    const state = withMarks(
      [
        [2, 0, "p1"],
        [2, 1, "p1"],
      ],
      { turn: "p1", forced: 2 },
    );
    const next = move(state, 2, 2);
    expect(core.isLegal(next, "p2", { board: 2, cell: 5 })).toBe(false);
    expect(() => move(next, 2, 5)).toThrow(/already decided/);
  });

  it("marks a full small board with no line as owned by nobody", () => {
    // board 0 holds X O X / X O O / O X . ; X plays the last cell without a line
    const marks: [number, number, "p1" | "p2"][] = [
      [0, 0, "p1"],
      [0, 1, "p2"],
      [0, 2, "p1"],
      [0, 3, "p2"],
      [0, 4, "p1"],
      [0, 5, "p1"],
      [0, 6, "p2"],
      [0, 7, "p1"],
    ];
    const state = withMarks(marks, { turn: "p2", forced: 0 });
    expect(winningCells(state, 0, "p2")).toEqual([]);
    const next = move(state, 0, 8);
    expect(next.owners[0]).toBe("none");
    expect(core.score?.(next)).toEqual({ p1: 0, p2: 0 });
    expect(next.winner).toBeNull();
  });

  it("finds the cells that would complete a line", () => {
    const state = withMarks([
      [1, 0, "p1"],
      [1, 1, "p1"],
      [1, 4, "p2"],
      [1, 8, "p2"],
    ]);
    expect(winningCells(state, 1, "p1")).toEqual([2]);
    expect(winningCells(state, 1, "p2")).toEqual([]);
    expect(
      winningCells(
        withMarks([], { owners: ["p1", null, null, null, null, null, null, null, null] }),
        0,
        "p1",
      ),
    ).toEqual([]);
  });

  it("finds a line through a list of values", () => {
    expect(lineOf(["a", "a", "a", "b", "b", "b", "c", "c", "c"], (v) => v === "b")).toEqual([
      3, 4, 5,
    ]);
    expect(lineOf([1, 2, 3, 4, 5, 6, 7, 8, 9], (v) => v === 1)).toBeNull();
  });
});

describe("9 super tic tac toe: winning the round", () => {
  const ownersOf = (owned: Record<number, "p1" | "p2" | "none">) =>
    Array.from({ length: 9 }, (_, i) => owned[i] ?? null);

  it("is won by three small boards in a line on the big grid", () => {
    const state = withMarks(
      [
        [2, 0, "p1"],
        [2, 1, "p1"],
      ],
      {
        turn: "p1",
        forced: 2,
        owners: ownersOf({ 0: "p1", 1: "p1" }),
      },
    );
    const next = move(state, 2, 2);
    expect(next.winner).toBe("p1");
    expect(next.line).toEqual([0, 1, 2]);
    expect(core.outcome(next)).toEqual({ winner: "p1" });
    expect(core.actor(next)).toBeNull();
    expect(core.legalActions?.(next, "p2")).toEqual([]);
    expect(core.isLegal(next, "p2", { board: 4, cell: 4 })).toBe(false);
    expect(() => move(next, 4, 4)).toThrow(/round is over/);
  });

  it("is won on a diagonal as well", () => {
    const state = withMarks(
      [
        [8, 3, "p2"],
        [8, 4, "p2"],
      ],
      {
        turn: "p2",
        forced: 8,
        owners: ownersOf({ 0: "p2", 4: "p2" }),
      },
    );
    const next = move(state, 8, 5);
    expect(core.outcome(next)).toEqual({ winner: "p2" });
    expect(next.line).toEqual([0, 4, 8]);
  });

  it("goes to the seat with more small boards when every board is decided", () => {
    // 8 boards decided without a big line: p1 owns 0, 1, 3, 5 (no line); p2 owns 2, 4 (no line); none: 6, 7. Board 8 is last.
    const owners = ownersOf({
      0: "p1",
      1: "p1",
      2: "p2",
      3: "p1",
      4: "p2",
      5: "p1",
      6: "none",
      7: "none",
    });
    const marks: [number, number, "p1" | "p2"][] = [
      [8, 0, "p1"],
      [8, 1, "p2"],
      [8, 2, "p1"],
      [8, 3, "p2"],
      [8, 4, "p1"],
      [8, 5, "p1"],
      [8, 6, "p2"],
      [8, 7, "p1"],
    ];
    const state = withMarks(marks, { turn: "p2", forced: 8, owners });
    const next = move(state, 8, 8);
    expect(next.owners[8]).toBe("none");
    expect(next.winner).toBe("p1");
    expect(core.outcome(next)).toEqual({ winner: "p1" });
    expect(next.line).toBeNull();
  });

  it("goes to the seat with more small boards when the last board it wins gives it more", () => {
    // p1 owns 0, 1, 3, 5, p2 owns 2, 4, 6, 7 with none in line; board 8 is won by p2 -> 4 against 5.
    const owners = ownersOf({
      0: "p1",
      1: "p1",
      2: "p2",
      3: "p1",
      4: "p2",
      5: "none",
      6: "none",
      7: "p2",
    });
    const state = withMarks(
      [
        [8, 0, "p2"],
        [8, 1, "p2"],
      ],
      { turn: "p2", forced: 8, owners },
    );
    const next = move(state, 8, 2);
    expect(next.owners[8]).toBe("p2");
    expect(next.winner).toBe("p2");
    expect(next.line).toBeNull();
  });

  it("is a draw when the boards are split evenly with no big line", () => {
    const owners = ownersOf({
      0: "p1",
      1: "p2",
      2: "p1",
      3: "p2",
      4: "p2",
      5: "p1",
      6: "none",
      7: "none",
    });
    const marks: [number, number, "p1" | "p2"][] = [
      [8, 0, "p1"],
      [8, 1, "p2"],
      [8, 2, "p1"],
      [8, 3, "p2"],
      [8, 4, "p1"],
      [8, 5, "p1"],
      [8, 6, "p2"],
      [8, 7, "p1"],
    ];
    const state = withMarks(marks, { turn: "p2", forced: 8, owners });
    const next = move(state, 8, 8);
    expect(next.winner).toBe("draw");
    expect(core.outcome(next)).toEqual({ winner: "draw" });
  });
});

describe("9 super tic tac toe: illegal input", () => {
  const state = play([[4, 4]]);

  it("rejects moves outside the forced board, on taken cells, and malformed actions", () => {
    expect(core.isLegal(state, "p2", { board: 4, cell: 0 })).toBe(true);
    expect(core.isLegal(state, "p2", { board: 3, cell: 0 })).toBe(false);
    expect(core.isLegal(state, "p2", { board: 4, cell: 4 })).toBe(false);
    expect(core.isLegal(state, "p2", { board: 9, cell: 0 })).toBe(false);
    expect(core.isLegal(state, "p2", { board: 4, cell: -1 })).toBe(false);
    expect(core.isLegal(state, "p2", { board: 4, cell: 1.5 })).toBe(false);
    expect(core.isLegal(state, "p2", { board: "4" as unknown as number, cell: 0 })).toBe(false);
    expect(core.isLegal(state, "p2", undefined as unknown as { board: number; cell: number })).toBe(
      false,
    );
  });

  it("rejects the seat that is not to move", () => {
    expect(core.isLegal(state, "p1", { board: 4, cell: 0 })).toBe(false);
  });

  it("throws descriptive errors when apply is forced with a bad action", () => {
    expect(() => move(state, 3, 0)).toThrow(/must be played in board 4/);
    expect(() => move(state, 4, 4)).toThrow(/cell 4:4 is taken/);
    expect(() => move(state, 9, 0)).toThrow(RangeError);
    expect(() => move(state, 4, Number.NaN)).toThrow(/from 0 to 8/);
  });

  it("does not change the state it was given", () => {
    const before = JSON.stringify(state);
    move(state, 4, 0);
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe("9 super tic tac toe: view and match", () => {
  it("shows the whole position to either seat with no hidden data", () => {
    const state = play([
      [4, 4],
      [4, 0],
    ]);
    const a = core.view(state, "p1");
    const b = core.view(state, "p2");
    expect({ ...a, you: "p2" }).toEqual(b);
    expect(a.cells).toEqual(state.cells);
    expect(a.forced).toBe(0);
  });

  it("plays 40 random games to a result, deterministically, with valid structure", () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const a = randomGame(seed);
      expect(randomGame(seed)).toEqual(a);
      expect(core.outcome(a)).not.toBeNull();
      expect(a.cells.filter((m) => m !== null)).toHaveLength(a.moves);
      expect(a.owners.length).toBe(9);
    }
  });

  it("reaches a draw somewhere in random play", () => {
    let seen = { p1: 0, p2: 0, draw: 0 };
    for (let seed = 1; seed <= 400; seed += 1) {
      const w = randomGame(seed).winner;
      if (w) seen = { ...seen, [w]: seen[w] + 1 };
    }
    expect(seen.p1).toBeGreaterThan(0);
    expect(seen.p2).toBeGreaterThan(0);
    expect(seen.draw).toBeGreaterThan(0);
  });

  it("runs as a one-round match and a rematch swaps who starts", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", level: 2, makeRng });
    runner.begin();
    const rng = makeRng(9);
    for (let i = 0; i < 100_000 && runner.state().match.phase !== "match-end"; i += 1) {
      const { game, match } = runner.state();
      if (match.phase === "playing" && game !== null && core.actor(game) !== null) {
        runner.submit(game.turn, rng.pick(core.legalActions?.(game, game.turn) ?? []));
      }
      runner.tick();
    }
    const done = runner.state().match;
    expect(done.phase).toBe("match-end");
    expect(done.round).toBe(1);
    expect(done.winner).not.toBeNull();
    runner.rematch();
    expect(runner.state().match.startSeat).toBe("p2");
  });
});
