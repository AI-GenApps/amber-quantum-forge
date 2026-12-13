import { describe, expect, it } from "vitest";
import { cardName, copyOf, rankOf, suitOf } from "../src/cards";
import { newGame } from "../src/deal";
import { applyMove, cardCount, isLegal, isWon, legalMoves } from "../src/game";
import { drawMove, move } from "../src/moves";
import { canDealRow } from "../src/spider";
import { type GameState, type Move, spiderOptions } from "../src/types";
import { board, cards } from "./helpers/build";

const S1 = spiderOptions(1);
const S2 = spiderOptions(2);
const S4 = spiderOptions(4);

const ok = (state: GameState, m: Move): GameState => {
  const next = applyMove(state, m);
  if (next === null) throw new Error(`expected legal ${m.kind}`);
  return next;
};

const run = (suit: string, from = 13, to = 1): string => {
  const names = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
  const out: string[] = [];
  for (let rank = from; rank >= to; rank--) out.push(`${names[rank - 1]}${suit}`);
  return out.join(" ");
};

const filler = (count: number): string[] => Array.from({ length: count }, () => "9C");

describe("spider deal", () => {
  it.each([S1, S2, S4])("deals 104 cards for %o", (options) => {
    const state = newGame({ options, seed: 11 });
    expect(cardCount(state)).toBe(104);
    expect(state.tableau.map((pile) => pile.length)).toEqual([6, 6, 6, 6, 5, 5, 5, 5, 5, 5]);
    expect(state.down).toEqual([5, 5, 5, 5, 4, 4, 4, 4, 4, 4]);
    expect(state.stock).toHaveLength(50);
  });

  it("uses only spades for one suit, two suits for two, four for four", () => {
    const suitsOf = (options: typeof S1): number[] => {
      const state = newGame({ options, seed: 5 });
      const all = [...state.stock, ...state.tableau.flat()];
      return [...new Set(all.map(suitOf))].sort();
    };
    expect(suitsOf(S1)).toEqual([3]);
    expect(suitsOf(S2)).toEqual([2, 3]);
    expect(suitsOf(S4)).toEqual([0, 1, 2, 3]);
  });

  it("holds eight copies of every rank in total", () => {
    const state = newGame({ options: S2, seed: 5 });
    const all = [...state.stock, ...state.tableau.flat()];
    for (let rank = 1; rank <= 13; rank++) {
      expect(all.filter((card) => rankOf(card) === rank)).toHaveLength(8);
    }
    expect(new Set(all.map(copyOf)).size).toBe(8);
    expect(cardName(all[0] as number)).toMatch(/^(10|[A2-9JQK])[CDHS]$/);
  });
});

describe("spider moves", () => {
  it("moves a single card onto a card one rank higher of any suit", () => {
    const next = ok(board(S2, { tableau: ["7H", "6S"] }), move("tt", 1, 0, 1));
    expect(next.tableau[0]).toEqual(cards("7H 6S"));
  });

  it("refuses a rank gap and a card onto a lower card", () => {
    expect(isLegal(board(S2, { tableau: ["8H", "6S"] }), move("tt", 1, 0, 1))).toBe(false);
    expect(isLegal(board(S2, { tableau: ["5H", "6S"] }), move("tt", 1, 0, 1))).toBe(false);
  });

  it("moves a same-suit run as a unit", () => {
    const next = ok(board(S2, { tableau: ["7H", "9S 8S 7S 6S"] }), move("tt", 1, 0, 1));
    expect(next.tableau[0]).toEqual(cards("7H 6S"));
    const full = ok(board(S2, { tableau: ["10H", "9S 8S 7S 6S"] }), move("tt", 1, 0, 4));
    expect(full.tableau[0]).toEqual(cards("10H 9S 8S 7S 6S"));
  });

  it("refuses to move a mixed-suit sequence", () => {
    const state = board(S2, { tableau: ["10H", "9S 8H 7S"] });
    expect(isLegal(state, move("tt", 1, 0, 3))).toBe(false);
    expect(isLegal(state, move("tt", 1, 0, 2))).toBe(false);
  });

  it("refuses to move face-down cards", () => {
    const state = board(S1, { tableau: ["10S", "9S 8S"], down: [0, 1] });
    expect(isLegal(state, move("tt", 1, 0, 2))).toBe(false);
  });

  it("allows any card or run on an empty column", () => {
    const state = board(S2, { tableau: ["", "5S 4S", "9H"] });
    expect(isLegal(state, move("tt", 1, 0, 2))).toBe(true);
    expect(isLegal(state, move("tt", 2, 0, 1))).toBe(true);
  });

  it("flips the card a move uncovers", () => {
    const next = ok(board(S1, { tableau: ["7S", "KS 6S"], down: [0, 1] }), move("tt", 1, 0, 1));
    expect(next.down[1]).toBe(0);
  });

  it("refuses a count of zero, a same-pile move and an empty source", () => {
    const state = board(S1, { tableau: ["7S", "6S", ""] });
    expect(isLegal(state, move("tt", 1, 0, 0))).toBe(false);
    expect(isLegal(state, move("tt", 1, 1, 1))).toBe(false);
    expect(isLegal(state, move("tt", 2, 0, 1))).toBe(false);
  });

  it("lists partial runs and deals as legal moves", () => {
    const state = board(S1, {
      tableau: ["7S", "9S 8S 7S 6S", "6S"],
      stock: "AS AS AS AS AS AS AS AS AS AS",
    });
    const moves = legalMoves(state);
    expect(moves.filter((m) => m.kind === "tt" && m.from === 1 && m.to === 0)).toHaveLength(1);
    expect(moves.some((m) => m.kind === "draw")).toBe(false);
  });

  it("rejects klondike and freecell moves", () => {
    const state = board(S1, { tableau: ["7S", "6S"] });
    expect(isLegal(state, move("wf"))).toBe(false);
    expect(isLegal(state, move("tc", 0, 0))).toBe(false);
    expect(isLegal(state, move("recycle", 0, 0, 0))).toBe(false);
  });
});

describe("spider stock deals", () => {
  const stock = "2S 3S 4S 5S 6S 7S 8S 9S 10S JS 2H 3H 4H 5H 6H 7H 8H 9H 10H JH";

  it("deals one card on every pile, the top of the stock on the first pile", () => {
    const tableau = filler(10);
    const next = ok(board(S1, { tableau, stock }), drawMove());
    expect(next.stock).toHaveLength(10);
    expect(next.tableau[0]).toEqual(cards("9C JH"));
    expect(next.tableau[9]).toEqual(cards("9C 2H"));
    expect(next.tableau.every((pile) => pile.length === 2)).toBe(true);
  });

  it("refuses to deal while a column is empty", () => {
    const tableau = [...filler(9), ""];
    const state = board(S1, { tableau, stock });
    expect(canDealRow(state)).toBe(false);
    expect(isLegal(state, drawMove())).toBe(false);
  });

  it("deals onto empty columns when the option is on", () => {
    const tableau = [...filler(9), ""];
    const state = board(spiderOptions(1, true), { tableau, stock });
    expect(isLegal(state, drawMove())).toBe(true);
  });

  it("refuses to deal an empty stock", () => {
    expect(isLegal(board(S1, { tableau: filler(10) }), drawMove())).toBe(false);
  });

  it("completes a run when a dealt card finishes it", () => {
    const tableau = [run("S", 13, 2), ...filler(9)];
    const state = board(S1, { tableau, stock: `${"2S 2S 2S 2S 2S 2S 2S 2S 2S"} AS` });
    const next = ok(state, drawMove());
    expect(next.foundation).toEqual([3]);
    expect(next.tableau[0]).toEqual([]);
  });

  it("charges a point per deal", () => {
    const state = board(S1, { tableau: filler(10), stock, score: 500 });
    expect(ok(state, drawMove()).score).toBe(499);
  });
});

describe("spider run removal", () => {
  it("removes a K to A same-suit run the moment it forms and scores one hundred", () => {
    const state = board(S1, { tableau: [run("S", 13, 2), "AS"], score: 300 });
    const next = ok(state, move("tt", 1, 0, 1));
    expect(next.tableau[0]).toEqual([]);
    expect(next.foundation).toEqual([3]);
    expect(next.score).toBe(300 - 1 + 100);
  });

  it("removes a run built from a moved partial run", () => {
    const state = board(S1, { tableau: [run("S", 13, 5), run("S", 4, 1)] });
    const next = ok(state, move("tt", 1, 0, 4));
    expect(next.foundation).toEqual([3]);
    expect(next.tableau[0]).toEqual([]);
  });

  it("does not remove a K to A run with a mixed suit", () => {
    const mixed = `${run("S", 13, 3)} 2H`;
    const state = board(S2, { tableau: [mixed, "AH"] });
    const next = ok(state, move("tt", 1, 0, 1));
    expect(next.foundation).toEqual([]);
    expect(next.tableau[0]).toHaveLength(13);
  });

  it("does not remove a twelve card run that stops at the queen", () => {
    const state = board(S1, { tableau: [run("S", 12, 2), "AS"] });
    expect(ok(state, move("tt", 1, 0, 1)).foundation).toEqual([]);
  });

  it("does not remove a K to A run that still has face-down cards inside it", () => {
    const state = board(S1, { tableau: [run("S", 13, 2), "AS"], down: [3] });
    expect(ok(state, move("tt", 1, 0, 1)).foundation).toEqual([]);
  });

  it("flips the card under a removed run", () => {
    const state = board(S1, { tableau: [`5H ${run("S", 13, 2)}`, "AS"], down: [1] });
    const next = ok(state, move("tt", 1, 0, 1));
    expect(next.tableau[0]).toEqual(cards("5H"));
    expect(next.down[0]).toBe(0);
  });

  it("leaves the cards beneath a removed run in place", () => {
    const state = board(S1, { tableau: [`QH ${run("S", 13, 2)}`, "AS"] });
    expect(ok(state, move("tt", 1, 0, 1)).tableau[0]).toEqual(cards("QH"));
  });

  it("records the suit of every removed run", () => {
    const state = board(S2, { tableau: [run("H", 13, 2), "AH"], foundation: [3] });
    expect(ok(state, move("tt", 1, 0, 1)).foundation).toEqual([3, 2]);
  });

  it("wins when the eighth run is removed", () => {
    const state = board(S1, {
      tableau: [run("S", 13, 2), "AS"],
      foundation: [3, 3, 3, 3, 3, 3, 3],
    });
    const next = ok(state, move("tt", 1, 0, 1));
    expect(next.foundation).toHaveLength(8);
    expect(isWon(next)).toBe(true);
    expect(isWon(state)).toBe(false);
  });

  it("scores one point per move and floors at zero", () => {
    const state = board(S1, { tableau: ["7S", "6S"], score: 0 });
    expect(ok(state, move("tt", 1, 0, 1)).score).toBe(0);
    expect(ok({ ...state, score: 10 }, move("tt", 1, 0, 1)).score).toBe(9);
  });

  it("starts a fresh game at five hundred points with zero runs", () => {
    const state = newGame({ options: S1, seed: 2 });
    expect(state.score).toBe(500);
    expect(state.foundation).toEqual([]);
  });
});

describe("spider move table", () => {
  const cases: readonly [string, Parameters<typeof board>[1], Move, boolean][] = [
    ["ace onto a two of another suit", { tableau: ["2H", "AS"] }, move("tt", 1, 0, 1), true],
    ["king onto nothing but an empty column", { tableau: ["", "KS"] }, move("tt", 1, 0, 1), true],
    ["queen onto a king", { tableau: ["KH", "QS"] }, move("tt", 1, 0, 1), true],
    ["king onto a queen", { tableau: ["QH", "KS"] }, move("tt", 1, 0, 1), false],
    [
      "two cards of different suits as a unit",
      { tableau: ["9H", "8S 7H"] },
      move("tt", 1, 0, 2),
      false,
    ],
    ["two cards of one suit as a unit", { tableau: ["9H", "8S 7S"] }, move("tt", 1, 0, 2), true],
    ["the top of a mixed pile alone", { tableau: ["9H", "8S 7H"] }, move("tt", 1, 0, 1), false],
    ["a card from an out-of-range pile", { tableau: ["9H", "8S"] }, move("tt", 12, 0, 1), false],
    ["a card to an out-of-range pile", { tableau: ["9H", "8S"] }, move("tt", 1, 12, 1), false],
    ["a non-integer count", { tableau: ["9H", "8S"] }, move("tt", 1, 0, 1.5), false],
    ["a negative count", { tableau: ["9H", "8S"] }, move("tt", 1, 0, -1), false],
  ];

  it.each(cases)("%s", (_name, spec, m, expected) => {
    expect(isLegal(board(S4, spec), m)).toBe(expected);
  });

  it("keeps copies of the same card distinct by deck", () => {
    const state = board(S1, { tableau: ["7S", "6S"] });
    expect(copyOf(state.tableau[0]?.[0] ?? 0)).toBe(0);
  });
});
