import { describe, expect, it } from "vitest";
import type { Seat } from "../../match/seats";
import { checkersOf, pipCount } from "./board";
import {
  ctx,
  fresh,
  inMove,
  inRoll,
  loadedRng,
  makeBoard,
  makeRng,
  play,
  rollWith,
} from "./helpers.testkit";
import { backgammonCore as core, metadata } from "./index";
import { legalMoves } from "./rules";
import { type BackgammonAction, type BackgammonState, MOVE_LIMIT } from "./types";

/** Blue holds its six home points, so a Red checker on the bar cannot enter. */
const closedBoard = (extra: Record<number, number> = {}) =>
  makeBoard(
    { 10: 1, ...extra },
    { 18: 2, 19: 2, 20: 2, 21: 2, 22: 2, 23: 2, 5: 3 },
    { bar: { p1: 1 } },
  );

describe("26 backgammon: setup and metadata", () => {
  it("describes the core and its catalog entry", () => {
    expect(core.id).toBe("26-backgammon");
    expect(core.kind).toBe("turn");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.passDevice).toBeUndefined();
    expect(metadata).toEqual({
      id: 26,
      slug: "backgammon",
      name: "Backgammon",
      arch: "CD",
      minTouchPoints: 1,
      hasBot: true,
    });
  });

  it("starts at the roll for the first seat, and a rematch hands the roll to the other seat", () => {
    const red = fresh("p1");
    const blue = fresh("p2");
    expect(red.phase).toBe("roll");
    expect(core.actor(red)).toBe("p1");
    expect(core.actor(blue)).toBe("p2");
    expect(core.outcome(red)).toBeNull();
    expect(core.legalActions?.(red, "p1")).toEqual([{ type: "roll" }]);
    expect(core.legalActions?.(red, "p2")).toEqual([]);
    expect(checkersOf(red, "p1")).toBe(15);
  });
});

describe("26 backgammon: rolling and moving", () => {
  it("rolls two dice, or four moves of one die after doubles", () => {
    const normal = rollWith(fresh(), 5, 3);
    expect(normal.phase).toBe("move");
    expect(normal.remaining).toEqual([5, 3]);
    expect(normal.roll).toEqual({ seat: "p1", dice: [5, 3], blocked: false });
    const doubles = rollWith(fresh(), 4, 4);
    expect(doubles.remaining).toEqual([4, 4, 4, 4]);
    const low = rollWith(fresh(), 2, 6);
    expect(low.remaining).toEqual([6, 2]);
  });

  it("rolls the same dice from the same seed and plays the same game from the same inputs", () => {
    const a = play(fresh(), "p1", { type: "roll" }, 7);
    const b = play(fresh(), "p1", { type: "roll" }, 7);
    expect(b).toEqual(a);
    const other = play(fresh(), "p1", { type: "roll" }, 8);
    expect(other.remaining.length).toBeGreaterThan(0);
  });

  it("plays one checker a die at a time and passes the turn after the last die", () => {
    let state = rollWith(fresh("p1"), 5, 3);
    const first = play(state, "p1", { type: "move", from: 12, die: 5 });
    expect(first.points[7]).toBe(4);
    expect(first.points[12]).toBe(4);
    expect(first.remaining).toEqual([3]);
    expect(first.turn).toBe("p1");
    expect(first.phase).toBe("move");
    expect(first.moves).toBe(1);
    state = play(first, "p1", { type: "move", from: 7, die: 3 });
    expect(state.turn).toBe("p2");
    expect(state.phase).toBe("roll");
    expect(state.remaining).toEqual([]);
    expect(core.actor(state)).toBe("p2");
    expect(checkersOf(state, "p1")).toBe(15);
  });

  it("hits a lone checker and sends it to the bar", () => {
    const board = makeBoard({ 10: 2, 12: 1 }, { 8: 1, 20: 2 });
    const state = inMove(board, "p1", [2, 1]);
    const hit = play(state, "p1", { type: "move", from: 10, die: 2 });
    expect(hit.bar.p2).toBe(1);
    expect(hit.points[8]).toBe(1);
  });

  it("requires entering from the bar first and ends the turn when the board is closed", () => {
    const state = inMove(closedBoard(), "p1", [3, 1]);
    expect(legalMoves(state, "p1")).toEqual([]);
    const open = inMove(makeBoard({ 10: 1 }, { 5: 3 }, { bar: { p1: 1 } }), "p1", [3, 1]);
    expect(legalMoves(open, "p1").every((m) => m.from === "bar")).toBe(true);
    expect(core.isLegal(open, "p1", { type: "move", from: 10, die: 3 })).toBe(false);
    const entered = play(open, "p1", { type: "move", from: "bar", die: 3 });
    expect(entered.bar.p1).toBe(0);
    expect(entered.points[21]).toBe(1);
  });

  it("loses the turn when no move is legal after the roll", () => {
    const state = inRoll(closedBoard(), "p1", 10);
    const next = play(state, "p1", { type: "roll" }, 3);
    expect(next.turn).toBe("p2");
    expect(next.phase).toBe("roll");
    expect(next.remaining).toEqual([]);
    expect(next.roll?.seat).toBe("p1");
    expect(next.roll?.blocked).toBe(true);
    expect(next.moves).toBe(11);
  });

  it("ends the turn early when the second die has no move", () => {
    const board = makeBoard({ 8: 1 }, { 7: 2, 4: 2 });
    const state = inMove(board, "p1", [3, 1]);
    const after = play(state, "p1", { type: "move", from: 8, die: 3 });
    expect(after.turn).toBe("p2");
    expect(after.remaining).toEqual([]);
  });

  it("bears checkers off and wins when the fifteenth leaves the board", () => {
    const board = makeBoard({ 0: 1 }, { 20: 1 }, { off: { p1: 14 } });
    const state = inMove(board, "p1", [1]);
    const won = play(state, "p1", { type: "move", from: 0, die: 1 });
    expect(won.phase).toBe("over");
    expect(won.winner).toBe("p1");
    expect(won.capped).toBe(false);
    expect(core.outcome(won)).toEqual({ winner: "p1" });
    expect(core.actor(won)).toBeNull();
    expect(core.legalActions?.(won, "p1")).toEqual([]);
    expect(core.isLegal(won, "p1", { type: "roll" })).toBe(false);

    const blue = inMove(makeBoard({ 3: 1 }, { 23: 1 }, { off: { p2: 14 } }), "p2", [1]);
    expect(core.outcome(play(blue, "p2", { type: "move", from: 23, die: 1 }))).toEqual({
      winner: "p2",
    });
  });

  it("bears off with a higher die from the highest point only", () => {
    const board = makeBoard({ 1: 2, 3: 1 }, { 20: 1 });
    const state = inMove(board, "p1", [6, 5]);
    expect(legalMoves(state, "p1").every((m) => m.from === 3)).toBe(true);
    const next = play(state, "p1", { type: "move", from: 3, die: 6 });
    expect(next.off.p1).toBe(1);
  });
});

describe("26 backgammon: illegal input", () => {
  const rolled = rollWith(fresh("p1"), 5, 3);

  it("refuses a roll out of turn, twice, or after the game", () => {
    expect(core.isLegal(fresh("p1"), "p2", { type: "roll" })).toBe(false);
    expect(core.isLegal(rolled, "p1", { type: "roll" })).toBe(false);
    expect(core.isLegal(fresh("p1"), "p1", { type: "roll" })).toBe(true);
  });

  it("refuses a move before the roll or from the wrong seat", () => {
    expect(core.isLegal(fresh("p1"), "p1", { type: "move", from: 12, die: 5 })).toBe(false);
    expect(core.isLegal(rolled, "p2", { type: "move", from: 0, die: 5 })).toBe(false);
  });

  it("refuses an empty source, a die that was not rolled and a blocked landing point", () => {
    expect(core.isLegal(rolled, "p1", { type: "move", from: 10, die: 5 })).toBe(false);
    expect(core.isLegal(rolled, "p1", { type: "move", from: 12, die: 4 })).toBe(false);
    const blocked = rollWith(fresh("p1"), 5, 1);
    // Point 23 minus 5 is 18, where Blue holds five checkers.
    expect(core.isLegal(blocked, "p1", { type: "move", from: 23, die: 5 })).toBe(false);
    expect(core.isLegal(blocked, "p1", { type: "move", from: "bar", die: 5 })).toBe(false);
  });

  it("refuses malformed actions without throwing", () => {
    const bad = [
      null,
      undefined,
      {},
      { type: "pass" },
      { type: "move" },
      { type: "move", from: 12 },
      { type: "move", from: 1.5, die: 5 },
      { type: "move", from: -1, die: 5 },
      { type: "move", from: 24, die: 5 },
      { type: "move", from: "top", die: 5 },
      { type: "move", from: 12, die: 7 },
      { type: "move", from: 12, die: 0 },
      { type: "move", from: 12, die: 2.5 },
    ] as unknown as BackgammonAction[];
    for (const action of bad) expect(core.isLegal(rolled, "p1", action)).toBe(false);
  });

  it("throws a descriptive error when apply is given an illegal action", () => {
    expect(() => play(rolled, "p1", { type: "move", from: 10, die: 5 })).toThrow(/backgammon/);
    expect(() => play(fresh(), "p2", { type: "roll" })).toThrow(/cannot play/);
  });

  it("does not change the state it is given", () => {
    const before = JSON.stringify(rolled);
    play(rolled, "p1", { type: "move", from: 12, die: 5 });
    expect(JSON.stringify(rolled)).toBe(before);
  });
});

describe("26 backgammon: the move limit", () => {
  const nearLimit = (board = makeBoard({ 10: 2, 2: 1 }, { 12: 3 })): BackgammonState =>
    inMove(board, "p1", [1], MOVE_LIMIT - 1);

  it("ends the game on the lower pip count", () => {
    const state = nearLimit();
    const done = play(state, "p1", { type: "move", from: 10, die: 1 });
    expect(done.phase).toBe("over");
    expect(done.capped).toBe(true);
    expect(done.moves).toBe(MOVE_LIMIT);
    expect(pipCount(done, "p1")).toBeLessThan(pipCount(done, "p2"));
    expect(done.winner).toBe("p1");
    expect(core.outcome(done)).toEqual({ winner: "p1" });
  });

  it("gives the win to Blue when it is ahead, and draws on equal pips", () => {
    const behind = nearLimit(makeBoard({ 20: 1, 22: 1 }, { 1: 1 }));
    const blueAhead = play(behind, "p1", { type: "move", from: 22, die: 1 });
    expect(blueAhead.winner).toBe("p2");
    // Red has 7 + 10 = 17 pips after the move, Blue 7 + 10 = 17.
    const equal = inMove(makeBoard({ 6: 1, 10: 1 }, { 17: 1, 14: 1 }), "p1", [1], MOVE_LIMIT - 1);
    const drawn = play(equal, "p1", { type: "move", from: 10, die: 1 });
    expect(pipCount(drawn, "p1")).toBe(pipCount(drawn, "p2"));
    expect(drawn.winner).toBe("draw");
    expect(core.outcome(drawn)).toEqual({ winner: "draw" });
  });

  it("counts a passed roll toward the limit", () => {
    const state = inRoll(closedBoard(), "p1", MOVE_LIMIT - 1);
    const done = play(state, "p1", { type: "roll" }, 4);
    expect(done.phase).toBe("over");
    expect(done.capped).toBe(true);
  });
});

describe("26 backgammon: view and standing", () => {
  it("shows everything to both seats and tags the viewer", () => {
    const state = rollWith(fresh(), 6, 1);
    const red = core.view(state, "p1");
    const blue = core.view(state, "p2");
    expect(red.you).toBe("p1");
    expect(blue.you).toBe("p2");
    expect({ ...red, you: "p2" }).toEqual(blue);
    expect(red.remaining).toEqual([6, 1]);
    expect(red.roll?.dice).toEqual([6, 1]);
  });

  it("scores by checkers borne off", () => {
    const state = inRoll(makeBoard({ 0: 1 }, { 23: 1 }, { off: { p1: 14, p2: 3 } }), "p1");
    expect(core.score?.(state)).toEqual({ p1: 14, p2: 3 });
  });

  it("plays random legal games to the end, keeping fifteen checkers a side", () => {
    for (let seed = 1; seed <= 4; seed += 1) {
      const rng = makeRng(seed);
      const picker = makeRng(seed + 100);
      let state = core.init({
        seed,
        options: {},
        rng,
        firstSeat: seed % 2 ? "p1" : "p2",
        mode: "friend",
        level: null,
      });
      let steps = 0;
      while (core.outcome(state) === null && steps < 3000) {
        const seat = core.actor(state) as Seat | null;
        if (seat === null) throw new Error("no actor in a live game");
        const actions = core.legalActions?.(state, seat) ?? [];
        expect(actions.length).toBeGreaterThan(0);
        const action = picker.pick(actions);
        expect(core.isLegal(state, seat, action)).toBe(true);
        state = core.apply(state, seat, action, ctx(steps + seed));
        expect(checkersOf(state, "p1")).toBe(15);
        expect(checkersOf(state, "p2")).toBe(15);
        steps += 1;
      }
      expect(core.outcome(state)).not.toBeNull();
    }
  });

  it("loadedRng feeds the dice in order", () => {
    const rng = loadedRng(2, 5);
    expect([rng.range(1, 6), rng.range(1, 6), rng.range(1, 6)]).toEqual([2, 5, 2]);
  });
});
