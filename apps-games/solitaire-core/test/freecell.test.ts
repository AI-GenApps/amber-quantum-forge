import { describe, expect, it } from "vitest";
import { newGame } from "../src/deal";
import { emptyColumnCount, freeCellCount, supermoveCapacity } from "../src/freecell";
import { applyMove, isLegal, isStuck, isWon, legalMoves } from "../src/game";
import { move } from "../src/moves";
import { EMPTY_CELL, freecellOptions, type GameState, type Move } from "../src/types";
import { board, cards } from "./helpers/build";

const FC = freecellOptions();

const ok = (state: GameState, m: Move): GameState => {
  const next = applyMove(state, m);
  if (next === null) throw new Error(`expected legal ${m.kind}`);
  return next;
};

const full = ["KS", "KH", "KD", "KC", "QS", "QH", "QD", "QC"];

describe("freecell deal", () => {
  it("deals eight cascades of 7,7,7,7,6,6,6,6 all face up with four empty cells", () => {
    const state = newGame({ options: FC, seed: 3 });
    expect(state.tableau.map((pile) => pile.length)).toEqual([7, 7, 7, 7, 6, 6, 6, 6]);
    expect(state.down.every((count) => count === 0)).toBe(true);
    expect(state.cells).toEqual([EMPTY_CELL, EMPTY_CELL, EMPTY_CELL, EMPTY_CELL]);
    expect(freeCellCount(state)).toBe(4);
  });
});

describe("freecell cascade moves", () => {
  it("moves a card onto the next higher card of the other colour", () => {
    const next = ok(board(FC, { tableau: ["7S", "6D"] }), move("tt", 1, 0, 1));
    expect(next.tableau[0]).toEqual(cards("7S 6D"));
  });

  it("refuses the same colour and a rank gap", () => {
    expect(isLegal(board(FC, { tableau: ["7S", "6C"] }), move("tt", 1, 0, 1))).toBe(false);
    expect(isLegal(board(FC, { tableau: ["8S", "6D"] }), move("tt", 1, 0, 1))).toBe(false);
  });

  it("accepts any card on an empty cascade", () => {
    const next = ok(board(FC, { tableau: ["", "4H"] }), move("tt", 1, 0, 1));
    expect(next.tableau[0]).toEqual(cards("4H"));
  });

  it("refuses a move from an empty cascade", () => {
    expect(isLegal(board(FC, { tableau: ["7S", ""] }), move("tt", 1, 0, 1))).toBe(false);
  });

  it("refuses a sequence that is not alternating and descending", () => {
    const state = board(FC, { tableau: ["8S", "7D 6D"] });
    expect(isLegal(state, move("tt", 1, 0, 2))).toBe(false);
  });

  it("moves a legal two card sequence with a free cell", () => {
    const next = ok(board(FC, { tableau: ["8S", "7D 6C"] }), move("tt", 1, 0, 2));
    expect(next.tableau[0]).toEqual(cards("8S 7D 6C"));
  });

  it("refuses a count larger than the cascade", () => {
    expect(isLegal(board(FC, { tableau: ["8S", "7D"] }), move("tt", 1, 0, 2))).toBe(false);
  });

  it("refuses a same-cascade move", () => {
    expect(isLegal(board(FC, { tableau: ["8S", "7D"] }), move("tt", 1, 1, 1))).toBe(false);
  });
});

describe("freecell supermove capacity", () => {
  const sequence = "9S 8D 7C 6H 5S 4D";

  it("is (cells + 1) with no empty cascades", () => {
    const state = board(FC, { tableau: ["10H", sequence, ...full.slice(0, 6)] });
    expect(supermoveCapacity(state, false)).toBe(5);
  });

  it("doubles for every empty cascade", () => {
    const state = board(FC, { tableau: ["10H", sequence, "", ...full.slice(0, 5)] });
    expect(supermoveCapacity(state, false)).toBe(10);
  });

  it("shrinks with filled cells", () => {
    const state = board(FC, {
      tableau: ["10H", sequence, ...full.slice(0, 6)],
      cells: ["AS", "AH"],
    });
    expect(supermoveCapacity(state, false)).toBe(3);
  });

  it("halves the capacity when the destination is the empty cascade", () => {
    const state = board(FC, { tableau: ["", sequence, ...full.slice(0, 6)] });
    expect(supermoveCapacity(state, true)).toBe(5);
    const two = board(FC, { tableau: ["", "", sequence, ...full.slice(0, 5)] });
    expect(supermoveCapacity(two, true)).toBe(10);
  });

  it("allows five cards with no empty cascade and refuses six", () => {
    const rest = full.slice(0, 6);
    const five = board(FC, { tableau: ["10H", "9S 8D 7C 6H 5S", ...rest] });
    expect(isLegal(five, move("tt", 1, 0, 5))).toBe(true);
    const six = board(FC, { tableau: ["10H", sequence, ...rest] });
    expect(isLegal(six, move("tt", 1, 0, 6))).toBe(false);
    expect(isLegal(six, move("tt", 1, 0, 5))).toBe(false);
  });

  it("allows ten cards with one empty cascade", () => {
    const long = "KS QD JC 10H 9S 8D 7C 6H 5S 4D";
    const state = board(FC, { tableau: ["", long, "AS", "AH", "AD", "AC", "2S", "2H"] });
    expect(isLegal(state, move("tt", 1, 0, 5))).toBe(true);
    expect(isLegal(state, move("tt", 1, 0, 6))).toBe(false);
  });

  it("uses a second empty cascade to double again", () => {
    const long = "KS QD JC 10H 9S 8D 7C 6H 5S 4D";
    const state = board(FC, { tableau: ["", "", long, "AS", "AH", "AD", "AC", "2S"] });
    expect(isLegal(state, move("tt", 2, 0, 10))).toBe(true);
    const target = board(FC, { tableau: ["JS", "", long, "AS", "AH", "AD", "AC", "2S"] });
    expect(supermoveCapacity(target, false)).toBe(10);
  });

  it("limits moves onto a card when the cells are full", () => {
    const cells = ["AS", "AH", "AD", "AC"];
    const two = board(FC, { tableau: ["10H", "9S 8D", "", ...full.slice(0, 5)], cells });
    expect(supermoveCapacity(two, false)).toBe(2);
    expect(isLegal(two, move("tt", 1, 0, 2))).toBe(true);
    const three = board(FC, { tableau: ["10H", "9S 8D 7C", "", ...full.slice(0, 5)], cells });
    expect(isLegal(three, move("tt", 1, 0, 3))).toBe(false);
  });

  it("counts empty cascades and free cells", () => {
    const state = board(FC, { tableau: ["", "", "KS"], cells: ["AS", null, null, "2S"] });
    expect(emptyColumnCount(state)).toBe(7);
    expect(freeCellCount(state)).toBe(2);
  });
});

describe("freecell cells", () => {
  it("parks a card in a free cell", () => {
    const next = ok(board(FC, { tableau: ["7S 6D"] }), move("tc", 0, 2));
    expect(next.cells[2]).toBe(board(FC, { tableau: ["6D"] }).tableau[0]?.[0]);
    expect(next.tableau[0]).toEqual(cards("7S"));
  });

  it("refuses an occupied cell", () => {
    expect(isLegal(board(FC, { tableau: ["7S"], cells: ["AS"] }), move("tc", 0, 0))).toBe(false);
  });

  it("refuses to park from an empty cascade", () => {
    expect(isLegal(board(FC, { tableau: [""] }), move("tc", 0, 0))).toBe(false);
  });

  it("returns a cell card to a cascade", () => {
    const next = ok(board(FC, { tableau: ["7S"], cells: ["6D"] }), move("ct", 0, 0));
    expect(next.tableau[0]).toEqual(cards("7S 6D"));
    expect(next.cells[0]).toBe(EMPTY_CELL);
  });

  it("refuses a cell card that does not stack and an empty cell", () => {
    expect(isLegal(board(FC, { tableau: ["7S"], cells: ["6C"] }), move("ct", 0, 0))).toBe(false);
    expect(isLegal(board(FC, { tableau: ["7S"] }), move("ct", 0, 0))).toBe(false);
  });

  it("places a cell card on an empty cascade", () => {
    expect(ok(board(FC, { tableau: [""], cells: ["QD"] }), move("ct", 0, 0)).tableau[0]).toEqual(
      cards("QD"),
    );
  });
});

describe("freecell foundations and score", () => {
  it("sends an ace from a cascade and scores ten", () => {
    const next = ok(board(FC, { tableau: ["5S AH"] }), move("tf", 0));
    expect(next.foundation[2]).toBe(1);
    expect(next.score).toBe(10);
  });

  it("sends a cell card to the foundation", () => {
    const next = ok(board(FC, { cells: ["2H"], foundation: [0, 0, 1, 0] }), move("cf", 0));
    expect(next.foundation[2]).toBe(2);
    expect(next.cells[0]).toBe(EMPTY_CELL);
  });

  it("refuses the wrong rank or suit", () => {
    expect(isLegal(board(FC, { tableau: ["2H"] }), move("tf", 0))).toBe(false);
    expect(isLegal(board(FC, { cells: ["2S"], foundation: [0, 0, 1, 0] }), move("cf", 0))).toBe(
      false,
    );
  });

  it("never moves a foundation card back", () => {
    expect(
      isLegal(board(FC, { tableau: ["7S"], foundation: [0, 6, 0, 0] }), move("ft", 1, 0)),
    ).toBe(false);
  });

  it("adds a win bonus that shrinks with moves", () => {
    const almost = { ...board(FC, { tableau: ["KS"], foundation: [13, 13, 13, 12] }), moves: 99 };
    const won = ok(almost, move("tf", 0));
    expect(isWon(won)).toBe(true);
    expect(won.score).toBe(520 + 400);
  });

  it("rejects klondike and spider only moves", () => {
    const state = board(FC, { tableau: ["7S"] });
    expect(isLegal(state, move("draw", 0, 0, 0))).toBe(false);
    expect(isLegal(state, move("wf"))).toBe(false);
  });

  it("is stuck when no card can move at all", () => {
    const state = board(FC, {
      tableau: ["9S", "9H", "9D", "9C", "7S", "7H", "7D", "7C"],
      cells: ["QS", "QH", "QD", "QC"],
    });
    expect(legalMoves(state)).toEqual([]);
    expect(isStuck(state)).toBe(true);
  });

  it("is not stuck while a cell is free", () => {
    const state = board(FC, { tableau: ["9S", "9H", "9D", "9C", "7S", "7H", "7D", "7C"] });
    expect(isStuck(state)).toBe(false);
  });
});

describe("freecell move table", () => {
  const cases: readonly [string, Parameters<typeof board>[1], Move, boolean][] = [
    ["black on red", { tableau: ["7H", "6S"] }, move("tt", 1, 0, 1), true],
    ["red on red", { tableau: ["7H", "6D"] }, move("tt", 1, 0, 1), false],
    ["ace on two", { tableau: ["2S", "AH"] }, move("tt", 1, 0, 1), true],
    ["king on queen", { tableau: ["QS", "KH"] }, move("tt", 1, 0, 1), false],
    ["queen on king", { tableau: ["KS", "QH"] }, move("tt", 1, 0, 1), true],
    ["card to out-of-range cascade", { tableau: ["7S", "6D"] }, move("tt", 1, 9, 1), false],
    ["card to out-of-range cell", { tableau: ["7S"] }, move("tc", 0, 7), false],
    ["cell to out-of-range cascade", { tableau: ["7S"], cells: ["6D"] }, move("ct", 0, 9), false],
    ["cell ace to foundation", { cells: ["AC"] }, move("cf", 0), true],
    ["empty cell to foundation", {}, move("cf", 0), false],
    [
      "fourth card to the last free cell",
      { tableau: ["7S"], cells: ["AS", "AH", "AD"] },
      move("tc", 0, 3),
      true,
    ],
    [
      "card to a full set of cells",
      { tableau: ["7S"], cells: ["AS", "AH", "AD", "AC"] },
      move("tc", 0, 3),
      false,
    ],
    ["recycle is not a freecell move", {}, move("recycle", 0, 0, 0), false],
  ];

  it.each(cases)("%s", (_name, spec, m, expected) => {
    expect(isLegal(board(FC, spec), m)).toBe(expected);
  });

  it("does not mutate the state it was given", () => {
    const state = board(FC, { tableau: ["7S", "6D"] });
    const before = JSON.stringify(state);
    ok(state, move("tt", 1, 0, 1));
    expect(JSON.stringify(state)).toBe(before);
  });
});
