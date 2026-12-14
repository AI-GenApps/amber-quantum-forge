import { describe, expect, it } from "vitest";
import { applyMove, isStuck, legalMoves } from "../src/game";
import { HINT_TEXT, hint } from "../src/hint";
import { move } from "../src/moves";
import { freecellOptions, klondikeOptions, spiderOptions } from "../src/types";
import {
  classifyMove,
  hasProductiveTableMove,
  hasUsefulMove,
  type MoveClass,
  stockAction,
} from "../src/useful";
import { board } from "./helpers/build";

const S1 = spiderOptions(1);
const S2 = spiderOptions(2);
const D1 = klondikeOptions(1);
const FC = freecellOptions();

const junk = (count: number, card = "2S"): string => Array(count).fill(card).join(" ");
const stack = (down: number, faceUp: string): string => `${junk(down)} ${faceUp}`.trim();

/**
 * The Spider 1-suit position the owner got stuck on: every tableau move only relocates cards.
 * Column 7 ends in a lone 10 here. With K Q J 10 in a row, sending 9 to 5 onto it would build a
 * nine-card run, which is real progress (see the next test).
 */
const ownerPosition = (stock = junk(20, "4S"), column7 = "KS QS 9S 10S") =>
  board(S1, {
    tableau: [
      stack(2, "8S 7S"),
      stack(2, "8S 7S 6S"),
      stack(1, "KS QS"),
      stack(2, "10S 9S 8S 7S 6S 5S"),
      stack(2, "3S"),
      stack(1, "10S"),
      stack(1, column7),
      stack(1, "10S"),
      stack(1, "QS"),
      stack(1, "3S 2S AS"),
    ],
    down: [2, 2, 1, 2, 2, 1, 1, 1, 1, 1],
    stock,
  });

const classes = (state: ReturnType<typeof ownerPosition>): MoveClass[] =>
  legalMoves(state, true)
    .filter((m) => m.kind !== "draw")
    .map((m) => classifyMove(state, m));

describe("the owner's spider position", () => {
  it("has tableau moves, and every one of them is a shuffle", () => {
    const state = ownerPosition();
    const tableau = legalMoves(state, true).filter((m) => m.kind === "tt");
    expect(tableau.length).toBeGreaterThanOrEqual(6);
    expect(classes(state).every((c) => c === "shuffle")).toBe(true);
    expect(hasProductiveTableMove(state)).toBe(false);
  });

  it("is useful only because a row can be dealt", () => {
    expect(hasUsefulMove(ownerPosition())).toBe(true);
    expect(hasUsefulMove(ownerPosition(""))).toBe(false);
    expect(stockAction(ownerPosition())?.kind).toBe("draw");
    expect(stockAction(ownerPosition(""))).toBeNull();
    expect(isStuck(ownerPosition(""))).toBe(false);
  });

  it("hints the deal instead of a shuffle", () => {
    const state = ownerPosition();
    const found = hint(state, 1);
    expect(found?.reason).toBe("deal");
    expect(found?.move.kind).toBe("draw");
    expect(found?.text).toBe(HINT_TEXT.deal);
  });

  it("hints a labelled shuffle when no row can be dealt", () => {
    const found = hint(ownerPosition(""), 1);
    expect(found?.reason).toBe("shuffle");
    expect(found?.text).toBe("Only sideways moves are left. Undo may help.");
    expect(found?.move.kind).toBe("tt");
  });
});

describe("spider classification", () => {
  it("counts building a run of nine onto a king-to-ten run as progress", () => {
    const state = ownerPosition(junk(20, "4S"), "KS QS JS 10S");
    expect(classifyMove(state, move("tt", 3, 6, 5))).toBe("productive");
    expect(hasProductiveTableMove(state)).toBe(true);
  });

  it("counts a move that turns a card up as productive", () => {
    const state = board(S1, { tableau: ["2S 6S", "7S"], down: [1, 0] });
    expect(classifyMove(state, move("tt", 0, 1, 1))).toBe("productive");
  });

  it("counts a move that empties a column as productive", () => {
    const state = board(S2, { tableau: ["5H", "6S"] });
    expect(classifyMove(state, move("tt", 0, 1, 1))).toBe("productive");
  });

  it("does not count moving a whole column into an empty column", () => {
    const state = board(S1, { tableau: ["KS QS"] });
    expect(classifyMove(state, move("tt", 0, 1, 2))).toBe("shuffle");
  });

  it("counts joining a longer run of one suit, and a card moving onto its own suit", () => {
    const state = board(S2, { tableau: ["7H 6S", "7S"] });
    expect(classifyMove(state, move("tt", 0, 1, 1))).toBe("productive");
  });

  it("treats leaving a same-suit run for another suit as a shuffle", () => {
    const state = board(S2, { tableau: ["7S 6S", "7H"] });
    expect(classifyMove(state, move("tt", 0, 1, 1))).toBe("shuffle");
  });

  it("treats moving between two columns of the same quality as a shuffle", () => {
    const state = board(S1, { tableau: [stack(1, "8S 7S"), stack(1, "8S 7S 6S")], down: [1, 1] });
    expect(classifyMove(state, move("tt", 1, 0, 1))).toBe("shuffle");
  });

  it("counts completing a king-to-ace run", () => {
    const state = board(S1, { tableau: ["KS QS JS 10S 9S 8S 7S 6S 5S 4S 3S 2S", "AS"] });
    expect(classifyMove(state, move("tt", 1, 0, 1))).toBe("productive");
  });

  it("counts filling the last empty column so a row can be dealt", () => {
    const filled = Array.from({ length: 8 }, () => "9S");
    const state = board(S1, { tableau: ["9S 8S", ...filled], stock: junk(10) });
    expect(legalMoves(state).some((m) => m.kind === "draw")).toBe(false);
    expect(classifyMove(state, move("tt", 0, 9, 1))).toBe("productive");
    expect(classifyMove(state, move("tt", 0, 1, 1))).toBe("shuffle");
  });

  it("classifies a deal as productive", () => {
    expect(classifyMove(ownerPosition(), move("draw", 0, 0, 0))).toBe("productive");
  });
});

describe("klondike classification", () => {
  const sideways = (stockCards = "", waste = "") =>
    board(D1, { tableau: ["8H 7S 6H", "8D 7C"], stock: stockCards, waste });

  it("calls moving a card between two matching columns a shuffle", () => {
    const state = sideways();
    expect(classifyMove(state, move("tt", 0, 1, 1))).toBe("shuffle");
    expect(hasProductiveTableMove(state)).toBe(false);
    expect(hasUsefulMove(state)).toBe(false);
  });

  it("counts a reveal, a waste play and a foundation move", () => {
    const reveal = board(D1, { tableau: ["2S 6H", "7C"], down: [1, 0] });
    expect(classifyMove(reveal, move("tt", 0, 1, 1))).toBe("productive");
    const waste = board(D1, { tableau: ["7C"], waste: "6H" });
    expect(classifyMove(waste, move("wt", 0, 0))).toBe("productive");
    const home = board(D1, { tableau: ["AS"] });
    expect(classifyMove(home, move("tf", 0))).toBe("productive");
  });

  it("does not count moving a king column into an empty column", () => {
    const state = board(D1, { tableau: ["KH"] });
    expect(classifyMove(state, move("tt", 0, 1, 1))).toBe("shuffle");
  });

  it("counts a move that uncovers a card for the foundation", () => {
    const state = board(D1, { tableau: ["AS 6H", "7C"], foundation: [0, 0, 0, 0] });
    expect(classifyMove(state, move("tt", 0, 1, 1))).toBe("productive");
  });

  it("is useful when drawing reaches a playable card, not when it cannot", () => {
    expect(hasUsefulMove(sideways("AS"))).toBe(true);
    expect(hasUsefulMove(sideways("9S"))).toBe(false);
    expect(stockAction(sideways("9S"))?.kind).toBe("draw");
    expect(stockAction(sideways("", "9S"))?.kind).toBe("recycle");
    expect(stockAction(sideways())).toBeNull();
  });

  it("hints a draw ahead of a shuffle, and a shuffle only when nothing can be drawn", () => {
    expect(hint(sideways("9S"), 1)?.reason).toBe("draw");
    const last = hint(sideways(), 1);
    expect(last?.reason).toBe("shuffle");
    expect(last?.text).toBe(HINT_TEXT.shuffle);
  });

  it("keeps a productive move ahead of the draw", () => {
    const state = board(D1, { tableau: ["2S 6H", "7C"], down: [1, 0], stock: "9S" });
    expect(hint(state, 1)?.reason).toBe("reveal");
  });
});

describe("freecell classification", () => {
  const sideways = () => board(FC, { tableau: ["9S 8H", "KC 9C"] });

  it("calls every move a shuffle when nothing opens up", () => {
    const state = sideways();
    const moves = legalMoves(state, true);
    expect(moves.length).toBeGreaterThan(2);
    expect(moves.every((m) => classifyMove(state, m) === "shuffle")).toBe(true);
    expect(hasUsefulMove(state)).toBe(false);
    expect(hint(state, 1)?.reason).toBe("shuffle");
  });

  it("counts a cell card going onto the tableau, and emptying a column", () => {
    const cell = board(FC, { tableau: ["KC 9C"], cells: ["8D"] });
    expect(classifyMove(cell, move("ct", 0, 0))).toBe("productive");
    const empties = board(FC, { tableau: ["9C", "KS 8H"] });
    expect(classifyMove(empties, move("tc", 0, 0))).toBe("productive");
  });

  it("counts a move that uncovers a card a free cell card fits on", () => {
    const state = board(FC, { tableau: ["9S 8H", "KC 9C"], cells: ["8D"] });
    expect(classifyMove(state, move("tt", 0, 1, 1))).toBe("productive");
  });

  it("counts a move that uncovers a card for the foundation", () => {
    const state = board(FC, { tableau: ["2S 8H", "KC 9C"], foundation: [0, 0, 0, 1] });
    expect(classifyMove(state, move("tt", 0, 1, 1))).toBe("productive");
  });
});

describe("undoing the previous move", () => {
  it("is a shuffle even when the move would otherwise make progress", () => {
    const before = board(D1, { tableau: ["2D"], foundation: [1, 0, 0, 0] });
    const back = move("ft", 0, 0);
    const after = applyMove(before, back);
    expect(after).not.toBeNull();
    const undo = move("tf", 0);
    expect(classifyMove(after as NonNullable<typeof after>, undo)).toBe("productive");
    expect(classifyMove(after as NonNullable<typeof after>, undo, before)).toBe("shuffle");
  });

  it("stops a hint from reversing the last move", () => {
    const state = board(S2, { tableau: ["6S 5H", "6H"] });
    const moved = applyMove(state, move("tt", 0, 1, 1));
    expect(moved).not.toBeNull();
    const now = moved as NonNullable<typeof moved>;
    expect(classifyMove(now, move("tt", 1, 0, 1), state)).toBe("shuffle");
  });
});
