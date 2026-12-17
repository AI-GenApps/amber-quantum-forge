import { describe, expect, it } from "vitest";
import { board, fresh, play, randomPosition } from "./helpers.testkit";
import { core, metadata } from "./index";
import {
  bloom,
  bloomKey,
  CELLS,
  countCells,
  countDots,
  NEIGHBOURS,
  ownedCells,
  START_CELLS,
} from "./rules";

const rng = { rng: undefined as never };

describe("64 dot bloom: metadata and setup", () => {
  it("exports the id, kind and catalog metadata", () => {
    expect(core.id).toBe("64-dot-bloom");
    expect(core.kind).toBe("turn");
    expect(core.match).toEqual({ pointsToWin: 2, maxRounds: 3 });
    expect(core.passDevice).toBeUndefined();
    expect(core.bot).toBeDefined();
    expect(metadata).toEqual({
      id: 64,
      slug: "dot-bloom",
      name: "Dot Bloom",
      arch: "GT",
      minTouchPoints: 1,
      hasBot: true,
    });
  });

  it("starts with one 3-dot cell each, a half turn apart, and the first seat to move", () => {
    const state = fresh("p2");
    expect(core.actor(state)).toBe("p2");
    expect(state.owner[17]).toBe("p1");
    expect(state.owner[7]).toBe("p2");
    expect(state.dots[17]).toBe(3);
    expect(state.dots[7]).toBe(3);
    expect(START_CELLS.p1 + START_CELLS.p2).toBe(CELLS - 1);
    expect(countCells(state, "p1")).toBe(1);
    expect(countDots(state, "p2")).toBe(3);
    expect(core.outcome(state)).toBeNull();
    expect(core.legalActions?.(state, "p1")).toEqual([{ cell: 17 }]);
    expect(core.legalActions?.(state, "p2")).toEqual([{ cell: 7 }]);
    expect(core.score?.(state)).toEqual({ p1: 1, p2: 1 });
  });

  it("has no hidden data: the view is the state plus the seat", () => {
    const state = fresh();
    expect(core.view(state, "p2")).toEqual({ ...state, you: "p2" });
  });

  it("knows the neighbours of corners, edges and the centre", () => {
    expect(NEIGHBOURS[0]).toEqual([1, 5]);
    expect(NEIGHBOURS[2]).toEqual([3, 7, 1]);
    expect(NEIGHBOURS[12]).toEqual([7, 13, 17, 11]);
    expect(NEIGHBOURS[24]).toEqual([19, 23]);
  });
});

describe("64 dot bloom: tapping and bursting", () => {
  it("adds one dot to a tapped own cell and hands the turn over", () => {
    const state = board(["..2..", ".....", ".....", ".....", "..b.."]);
    const next = core.apply(state, "p1", { cell: 2 }, rng);
    expect(next.dots[2]).toBe(3);
    expect(next.owner[2]).toBe("p1");
    expect(next.turn).toBe("p2");
    expect(next.last).toBe(2);
    expect(next.waves).toEqual([]);
    expect(next.moves).toBe(5);
    expect(state.dots[2]).toBe(2);
  });

  it("bursts a cell at 4 dots: it empties and its neighbours become the mover's with a dot each", () => {
    const next = play([17]);
    expect(next.waves).toEqual([[17]]);
    expect(next.owner[17]).toBeNull();
    expect(next.dots[17]).toBe(0);
    for (const near of [12, 16, 18, 22]) {
      expect(next.owner[near]).toBe("p1");
      expect(next.dots[near]).toBe(1);
    }
    expect(ownedCells(next, "p1")).toEqual([12, 16, 18, 22]);
  });

  it("flips rival cells and adds a dot to them", () => {
    const state = board([".....", "..a..", ".b3b.", "..b..", "....."]);
    const next = core.apply(state, "p1", { cell: 12 }, rng);
    expect(next.owner[7]).toBe("p1");
    expect(next.dots[7]).toBe(2);
    expect(next.owner[11]).toBe("p1");
    expect(next.owner[13]).toBe("p1");
    expect(next.owner[17]).toBe("p1");
    expect(countCells(next, "p2")).toBe(0);
  });

  it("loses dots at the edge: a corner burst gives only two neighbours a dot", () => {
    const state = board(["3....", ".....", ".....", ".....", "....b"]);
    const next = core.apply(state, "p1", { cell: 0 }, rng);
    expect(countDots(next, "p1")).toBe(2);
    expect(next.owner[1]).toBe("p1");
    expect(next.owner[5]).toBe("p1");
    expect(next.owner[0]).toBeNull();
  });

  it("keeps a bursting cell that is refilled by a neighbour in the same wave", () => {
    // two touching 3-dot cells; the tap bursts one, which pushes the other over; both burst together
    const next = bloom(
      board(["33...", ".....", ".....", ".....", "....b"]).owner,
      board(["33...", ".....", ".....", ".....", "....b"]).dots,
      "p1",
      0,
    );
    expect(next.waves).toEqual([[0], [1]]);
    expect(next.dots.every((dots) => dots < 4)).toBe(true);
  });

  it("resolves cells that reach 4 together as one wave", () => {
    const state = board([".3...", "333..", ".3...", ".....", "....b"]);
    const next = core.apply(state, "p1", { cell: 6 }, rng);
    expect(next.waves[0]).toEqual([6]);
    // the burst of 6 gives 1 dot to 1, 5, 7 and 11, which all hold 3 and burst together in wave two
    expect(next.waves[1]).toEqual([1, 5, 7, 11]);
    expect(next.dots.every((dots) => dots <= 3)).toBe(true);
  });

  it("gives every burst to the mover, even one set off in a rival cell", () => {
    const state = board(["..3..", "..c..", ".....", ".....", "....."]);
    const next = core.apply(state, "p1", { cell: 2 }, rng);
    expect(next.waves).toEqual([[2], [7]]);
    expect(countCells(next, "p2")).toBe(0);
    expect(next.winner).toBe("p1");
  });

  it("keeps ownership consistent after every move of random games", () => {
    for (let seed = 1; seed <= 25; seed += 1) {
      const end = randomPosition(seed, 120);
      for (let cell = 0; cell < CELLS; cell += 1) {
        expect(end.dots[cell]).toBeLessThan(4);
        expect(end.owner[cell] === null).toBe(end.dots[cell] === 0);
      }
    }
  });

  it("throws if a chain reaction never settles", () => {
    // a board of 4-dot cells can only settle; fake an endless chain by making every cell hold 1000 dots
    expect(() =>
      bloom(
        Array.from({ length: CELLS }, () => "p1" as const),
        Array.from({ length: CELLS }, () => 100_000),
        "p1",
        0,
      ),
    ).toThrow(/did not settle/);
  });
});

describe("64 dot bloom: illegal input", () => {
  const state = fresh();
  const bad = [
    { cell: 7 }, // the rival's cell
    { cell: 0 }, // an empty cell
    { cell: -1 },
    { cell: 25 },
    { cell: 1.5 },
    { cell: Number.NaN },
    { cell: "17" },
    {},
  ];
  it.each(bad)("rejects %j", (action) => {
    expect(core.isLegal(state, "p1", action as never)).toBe(false);
    expect(() => core.apply(state, "p1", action as never, rng)).toThrow(/cannot tap/);
  });

  it("rejects the wrong seat, null, undefined and any tap after the round ended", () => {
    expect(core.isLegal(state, "p2", { cell: 7 })).toBe(false);
    expect(core.isLegal(state, "p1", null as never)).toBe(false);
    expect(core.isLegal(state, "p1", undefined as never)).toBe(false);
    expect(bloomKey({} as never)).toBe("invalid");
    const won = board([".....", "..a..", "..3..", ".....", "....."]);
    const done = core.apply(won, "p1", { cell: 12 }, rng);
    expect(done.winner).toBe("p1");
    expect(core.isLegal(done, "p2", { cell: 7 })).toBe(false);
    expect(core.legalActions?.(done, "p1")).toEqual([]);
  });
});

describe("64 dot bloom: the round result", () => {
  it("is won by the mover when the rival owns no cell after the move", () => {
    const state = board([".....", "..a..", "..3..", ".....", "....."]);
    const done = core.apply(state, "p1", { cell: 12 }, rng);
    expect(core.outcome(done)).toEqual({ winner: "p1" });
    expect(core.actor(done)).toBeNull();
  });

  it("is won by the second seat too", () => {
    const state = board([".....", "..1..", "..c..", ".....", "....."], "p2");
    expect(core.outcome(core.apply(state, "p2", { cell: 12 }, rng))).toEqual({ winner: "p2" });
  });

  it("does not end before both seats have moved once", () => {
    const state = board([".....", "..a..", "..3..", ".....", "....."], "p1", 0);
    expect(core.outcome(core.apply(state, "p1", { cell: 12 }, rng))).toBeNull();
  });

  it("decides on cells when 40 moves per seat have been played", () => {
    const state = board(["11...", ".....", ".....", ".....", "....b"], "p1", 79);
    expect(core.outcome(core.apply(state, "p1", { cell: 0 }, rng))).toEqual({ winner: "p1" });
    const blue = board(["1....", ".....", ".....", ".....", "...bb"], "p1", 79);
    expect(core.outcome(core.apply(blue, "p1", { cell: 0 }, rng))).toEqual({ winner: "p2" });
  });

  it("then on dots, and calls it a draw when those are level too", () => {
    const dots = board(["1....", ".....", ".....", ".....", "....c"], "p1", 79);
    expect(core.outcome(core.apply(dots, "p1", { cell: 0 }, rng))).toEqual({ winner: "p2" });
    const level = board(["2....", ".....", ".....", ".....", "....c"], "p1", 79);
    expect(core.outcome(core.apply(level, "p1", { cell: 0 }, rng))).toEqual({ winner: "draw" });
  });

  it("always ends: random games finish within the move limit", () => {
    for (let seed = 1; seed <= 10; seed += 1) {
      const end = randomPosition(seed, 400);
      expect(core.outcome(end)).not.toBeNull();
      expect(end.moves).toBeLessThanOrEqual(80);
    }
  });
});

describe("64 dot bloom: determinism", () => {
  it("gives the same state for the same seed and the same taps", () => {
    expect(randomPosition(5, 30)).toEqual(randomPosition(5, 30));
    expect(randomPosition(5, 30)).not.toEqual(randomPosition(6, 30));
  });
});
