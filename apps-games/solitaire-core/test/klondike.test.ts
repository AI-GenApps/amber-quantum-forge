import { describe, expect, it } from "vitest";
import { applyMove, isLegal, isStuck, isWon, legalMoves } from "../src/game";
import { drawMove, move, recycleMove } from "../src/moves";
import { type GameState, klondikeOptions, type Move } from "../src/types";
import { board, c, cards } from "./helpers/build";

const D1 = klondikeOptions(1);
const D3 = klondikeOptions(3);

const ok = (state: GameState, m: Move): GameState => {
  const next = applyMove(state, m);
  if (next === null) throw new Error(`expected legal ${m.kind}`);
  return next;
};

describe("klondike tableau moves", () => {
  it("moves a red six onto a black seven", () => {
    const next = ok(board(D1, { tableau: ["7S", "6D"] }), move("tt", 1, 0, 1));
    expect(next.tableau[0]).toEqual(cards("7S 6D"));
    expect(next.tableau[1]).toEqual([]);
  });

  it("refuses the same colour", () => {
    expect(isLegal(board(D1, { tableau: ["7S", "6C"] }), move("tt", 1, 0, 1))).toBe(false);
  });

  it("refuses a rank gap", () => {
    expect(isLegal(board(D1, { tableau: ["8S", "6D"] }), move("tt", 1, 0, 1))).toBe(false);
  });

  it("refuses to build a card on a lower card", () => {
    expect(isLegal(board(D1, { tableau: ["5S", "6D"] }), move("tt", 1, 0, 1))).toBe(false);
  });

  it("allows only a king on an empty column", () => {
    const state = board(D1, { tableau: ["", "KH", "QS", "AD", "10C"] });
    expect(isLegal(state, move("tt", 1, 0, 1))).toBe(true);
    expect(isLegal(state, move("tt", 2, 0, 1))).toBe(false);
    expect(isLegal(state, move("tt", 3, 0, 1))).toBe(false);
    expect(isLegal(state, move("tt", 4, 0, 1))).toBe(false);
  });

  it("moves a king-headed sequence to an empty column", () => {
    const state = board(D1, { tableau: ["", "KH QS JD"] });
    const next = ok(state, move("tt", 1, 0, 3));
    expect(next.tableau[0]).toEqual(cards("KH QS JD"));
  });

  it("refuses a sequence that does not start with a king on an empty column", () => {
    expect(isLegal(board(D1, { tableau: ["", "QS JD"] }), move("tt", 1, 0, 2))).toBe(false);
  });

  it("moves a sequence as a unit", () => {
    const next = ok(board(D1, { tableau: ["8S", "7D 6C 5H"] }), move("tt", 1, 0, 3));
    expect(next.tableau[0]).toEqual(cards("8S 7D 6C 5H"));
  });

  it("moves part of a sequence", () => {
    const next = ok(board(D1, { tableau: ["7S", "9C 8D 7D 6D"] }), move("tt", 1, 0, 1));
    expect(next.tableau[0]).toEqual(cards("7S 6D"));
  });

  it("refuses a broken sequence", () => {
    expect(isLegal(board(D1, { tableau: ["8S", "7D 6C 4H"] }), move("tt", 1, 0, 3))).toBe(false);
  });

  it("refuses to move face-down cards", () => {
    expect(
      isLegal(board(D1, { tableau: ["8S", "7D 6C"], down: [0, 1] }), move("tt", 1, 0, 2)),
    ).toBe(false);
  });

  it("flips the revealed card and scores five", () => {
    const next = ok(board(D1, { tableau: ["7S", "KC 6D"], down: [0, 1] }), move("tt", 1, 0, 1));
    expect(next.down[1]).toBe(0);
    expect(next.score).toBe(5);
  });

  it("scores nothing when no card is revealed", () => {
    const next = ok(board(D1, { tableau: ["7S", "6D"] }), move("tt", 1, 0, 1));
    expect(next.score).toBe(0);
  });

  it("refuses a zero count and a same-pile move", () => {
    const state = board(D1, { tableau: ["7S", "6D"] });
    expect(isLegal(state, move("tt", 1, 0, 0))).toBe(false);
    expect(isLegal(state, move("tt", 1, 1, 1))).toBe(false);
  });

  it("refuses a move from an empty pile", () => {
    expect(isLegal(board(D1, { tableau: ["7S", ""] }), move("tt", 1, 0, 1))).toBe(false);
  });

  it("counts every applied move", () => {
    const state = board(D1, { tableau: ["7S", "6D"], stock: "2C" });
    expect(ok(ok(state, move("tt", 1, 0, 1)), drawMove()).moves).toBe(2);
  });
});

describe("klondike foundations", () => {
  it("accepts an ace from the waste and scores ten", () => {
    const next = ok(board(D1, { waste: "AS" }), move("wf"));
    expect(next.foundation[3]).toBe(1);
    expect(next.score).toBe(10);
    expect(next.waste).toEqual([]);
  });

  it("refuses a two on an empty foundation", () => {
    expect(isLegal(board(D1, { waste: "2S" }), move("wf"))).toBe(false);
  });

  it("builds a suit upwards", () => {
    const next = ok(board(D1, { waste: "2S", foundation: [0, 0, 0, 1] }), move("wf"));
    expect(next.foundation[3]).toBe(2);
  });

  it("refuses the wrong suit", () => {
    expect(isLegal(board(D1, { waste: "2H", foundation: [0, 0, 0, 1] }), move("wf"))).toBe(false);
  });

  it("moves a tableau top to the foundation and flips, scoring fifteen", () => {
    const next = ok(board(D1, { tableau: ["KC AD"], down: [1] }), move("tf", 0));
    expect(next.foundation[1]).toBe(1);
    expect(next.down[0]).toBe(0);
    expect(next.score).toBe(15);
  });

  it("refuses a buried card", () => {
    expect(isLegal(board(D1, { tableau: ["AD 5S"] }), move("tf", 0))).toBe(false);
  });

  it("brings a card back from the foundation for minus fifteen", () => {
    const state = board(D1, { tableau: ["7S"], foundation: [0, 6, 0, 0], score: 40 });
    const next = ok(state, move("ft", 1, 0));
    expect(next.tableau[0]).toEqual(cards("7S 6D"));
    expect(next.foundation[1]).toBe(5);
    expect(next.score).toBe(25);
  });

  it("refuses a foundation card that does not stack", () => {
    const state = board(D1, { tableau: ["7S"], foundation: [6, 0, 0, 0] });
    expect(isLegal(state, move("ft", 0, 0))).toBe(false);
  });

  it("refuses an empty foundation", () => {
    expect(isLegal(board(D1, { tableau: ["7S"] }), move("ft", 1, 0))).toBe(false);
  });

  it("returns a king to an empty column", () => {
    const state = board(D1, { tableau: [""], foundation: [0, 13, 0, 0] });
    expect(ok(state, move("ft", 1, 0)).tableau[0]).toEqual(cards("KD"));
  });

  it("never lets the score go below zero", () => {
    const state = board(D1, { tableau: ["7S"], foundation: [0, 6, 0, 0], score: 5 });
    expect(ok(state, move("ft", 1, 0)).score).toBe(0);
  });

  it("detects a won deal", () => {
    expect(isWon(board(D1, { foundation: [13, 13, 13, 13] }))).toBe(true);
    expect(isWon(board(D1, { foundation: [13, 13, 13, 12] }))).toBe(false);
  });
});

describe("klondike waste and stock", () => {
  it("plays the waste top onto the tableau for five", () => {
    const next = ok(board(D1, { tableau: ["7S"], waste: "AH 6D" }), move("wt", 0, 0));
    expect(next.tableau[0]).toEqual(cards("7S 6D"));
    expect(next.waste).toEqual(cards("AH"));
    expect(next.score).toBe(5);
  });

  it("refuses an empty waste", () => {
    expect(isLegal(board(D1, { tableau: ["7S"] }), move("wt", 0, 0))).toBe(false);
  });

  it("draws one card", () => {
    const next = ok(board(D1, { stock: "2C 3C 4C" }), drawMove());
    expect(next.waste).toEqual(cards("4C"));
    expect(next.stock).toEqual(cards("2C 3C"));
  });

  it("draws three cards with the third on top of the waste", () => {
    const next = ok(board(D3, { stock: "2C 3C 4C 5C 6C" }), drawMove());
    expect(next.waste).toEqual(cards("6C 5C 4C"));
    expect(next.stock).toEqual(cards("2C 3C"));
  });

  it("draws what is left when fewer than three remain", () => {
    const next = ok(board(D3, { stock: "2C 3C" }), drawMove());
    expect(next.waste).toEqual(cards("3C 2C"));
    expect(next.stock).toEqual([]);
  });

  it("refuses to draw from an empty stock", () => {
    expect(isLegal(board(D1, { waste: "2C" }), drawMove())).toBe(false);
  });

  it("refuses to recycle while the stock has cards", () => {
    expect(isLegal(board(D1, { stock: "2C", waste: "3C" }), recycleMove())).toBe(false);
  });

  it("refuses to recycle an empty waste", () => {
    expect(isLegal(board(D1, {}), recycleMove())).toBe(false);
  });

  it("recycles in the original order for draw one", () => {
    let state = board(D1, { stock: "2C 3C 4C 5C" });
    const original = state.stock;
    for (let i = 0; i < 4; i++) state = ok(state, drawMove());
    expect(state.stock).toEqual([]);
    state = ok(state, recycleMove());
    expect(state.stock).toEqual(original);
    expect(state.waste).toEqual([]);
    expect(state.passes).toBe(1);
  });

  it("keeps the draw-three stock order across a recycle", () => {
    let state = board(D3, { stock: "2C 3C 4C 5C 6C 7C 8C 9C" });
    const original = state.stock;
    while (state.stock.length > 0) state = ok(state, drawMove());
    expect(state.waste).toEqual(cards("9C 8C 7C 6C 5C 4C 3C 2C"));
    state = ok(state, recycleMove());
    expect(state.stock).toEqual(original);
    const again = ok(state, drawMove());
    expect(again.waste).toEqual(cards("9C 8C 7C"));
  });

  it("limits redeals when asked", () => {
    const limited = klondikeOptions(1, 1);
    let state = board(limited, { stock: "2C" });
    state = ok(state, drawMove());
    state = ok(state, recycleMove());
    state = ok(state, drawMove());
    expect(isLegal(state, recycleMove())).toBe(false);
  });

  it("allows unlimited redeals by default", () => {
    let state = board(D1, { stock: "2C" });
    for (let i = 0; i < 6; i++) {
      state = ok(state, drawMove());
      state = ok(state, recycleMove());
    }
    expect(state.passes).toBe(6);
  });
});

describe("klondike scoring and standing", () => {
  it("charges one hundred for a draw-one recycle, floored at zero", () => {
    expect(ok(board(D1, { waste: "2C", score: 250 }), recycleMove()).score).toBe(150);
    expect(ok(board(D1, { waste: "2C", score: 30 }), recycleMove()).score).toBe(0);
  });

  it("makes the first two draw-three recycles free and charges twenty after", () => {
    let state = board(D3, { waste: "2C", score: 100 });
    state = ok(state, recycleMove());
    expect(state.score).toBe(100);
    state = ok(ok(state, drawMove()), recycleMove());
    expect(state.score).toBe(100);
    state = ok(ok(state, drawMove()), recycleMove());
    expect(state.score).toBe(80);
  });

  it("lists legal moves and the draw", () => {
    const state = board(D1, { tableau: ["7S", "6D"], stock: "2C" });
    const kinds = legalMoves(state).map((m) => m.kind);
    expect(kinds).toContain("tt");
    expect(kinds).toContain("draw");
  });

  it("dedupes empty columns and pointless king shuffles when pruning", () => {
    const state = board(D1, { tableau: ["9D KH", "", ""], down: [1] });
    expect(legalMoves(state).filter((m) => m.kind === "tt")).toHaveLength(6);
    expect(legalMoves(state, true).filter((m) => m.kind === "tt")).toHaveLength(1);
    const lone = board(D1, { tableau: ["KH"] });
    expect(legalMoves(lone).filter((m) => m.kind === "tt")).toHaveLength(6);
    expect(legalMoves(lone, true).filter((m) => m.kind === "tt")).toHaveLength(0);
  });

  it("is stuck when nothing can move and the stock cycle gives nothing", () => {
    const state = board(D1, { tableau: ["KH", "KS"], waste: "2C", stock: "3C" });
    expect(isStuck(state)).toBe(true);
  });

  it("is not stuck when drawing reveals a playable card", () => {
    const state = board(D1, { tableau: ["7S"], stock: "6D 2C" });
    expect(isStuck(state)).toBe(false);
  });

  it("is not stuck when a card can reach the foundation", () => {
    expect(isStuck(board(D1, { tableau: ["AH"] }))).toBe(false);
  });

  it("treats a stock-less, move-less deal as stuck", () => {
    expect(isStuck(board(D1, { tableau: ["KH"] }))).toBe(true);
  });
});

describe("klondike handles a full deal", () => {
  it("deals 28 tableau cards with one face-up per pile and a 24 card stock", async () => {
    const { newGame } = await import("../src/deal");
    const state = newGame({ options: D1, seed: 7 });
    expect(state.tableau.map((pile) => pile.length)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(state.down).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(state.stock).toHaveLength(24);
    expect(c("AS")).toBe(39);
  });
});
