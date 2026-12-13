import { describe, expect, it } from "vitest";
import {
  applySafeMoves,
  autoCompleteMoves,
  canAutoComplete,
  isSafeFoundationCard,
  nextAutoMove,
} from "../src/auto";
import { newGame } from "../src/deal";
import { applyMove, isLegal, isWon } from "../src/game";
import { HINT_TEXT, hint } from "../src/hint";
import { solveDeal } from "../src/solver";
import { defaultOptions, freecellOptions, klondikeOptions, spiderOptions } from "../src/types";
import { board, c } from "./helpers/build";

const D1 = klondikeOptions(1);
const FC = freecellOptions();

describe("safe foundation moves", () => {
  it("always plays aces and twos", () => {
    expect(isSafeFoundationCard(board(D1, {}), c("AS"))).toBe(true);
    expect(isSafeFoundationCard(board(D1, { foundation: [0, 0, 0, 1] }), c("2S"))).toBe(true);
  });

  it("plays a three only once both opposite-colour twos are home", () => {
    const early = board(D1, { foundation: [0, 1, 0, 2] });
    expect(isSafeFoundationCard(early, c("3S"))).toBe(false);
    const ready = board(D1, { foundation: [0, 2, 2, 2] });
    expect(isSafeFoundationCard(ready, c("3S"))).toBe(true);
    const clubs = board(D1, { foundation: [2, 0, 0, 0] });
    expect(isSafeFoundationCard(clubs, c("3C"))).toBe(false);
  });

  it("never plays a card out of order", () => {
    expect(isSafeFoundationCard(board(D1, {}), c("2S"))).toBe(false);
  });

  it("chains safe moves from cascades, cells and waste", () => {
    const state = board(FC, { tableau: ["5S 2H AH", "AS"], cells: ["2S"] });
    const settled = applySafeMoves(state);
    expect(settled.moves.length).toBe(4);
    expect(settled.state.foundation).toEqual([0, 0, 2, 2]);
  });

  it("finds the next automatic move or none", () => {
    expect(nextAutoMove(board(D1, { waste: "AS" }))?.kind).toBe("wf");
    expect(nextAutoMove(board(D1, { tableau: ["5S"] }))).toBeNull();
    expect(nextAutoMove(board(spiderOptions(1), { tableau: ["AS"] }))).toBeNull();
  });
});

describe("auto complete", () => {
  it("completes a klondike deal with every card face up and the stock empty", () => {
    const state = board(D1, {
      tableau: ["KS QS", "KH QH"],
      foundation: [13, 13, 11, 11],
      waste: "",
    });
    expect(canAutoComplete(state)).toBe(true);
    const moves = autoCompleteMoves(state);
    expect(moves).not.toBeNull();
    let current = state;
    for (const m of moves ?? []) current = applyMove(current, m) ?? current;
    expect(isWon(current)).toBe(true);
  });

  it("refuses while a card is face down or the stock has cards", () => {
    const hidden = board(D1, { tableau: ["KH 2S", "AS"], down: [1], foundation: [13, 13, 13, 0] });
    expect(canAutoComplete(hidden)).toBe(false);
    const stocked = board(D1, { tableau: ["AS"], stock: "2S", foundation: [13, 13, 13, 0] });
    expect(canAutoComplete(stocked)).toBe(false);
  });

  it("refuses when a card is blocked behind a card that cannot go up", () => {
    const state = board(FC, { tableau: ["AS 5H"], foundation: [13, 13, 13, 0] });
    expect(canAutoComplete(state)).toBe(false);
  });

  it("never applies to a won deal or to spider", () => {
    expect(canAutoComplete(board(D1, { foundation: [13, 13, 13, 13] }))).toBe(false);
    expect(autoCompleteMoves(board(spiderOptions(1), {}))).toBeNull();
  });

  it("completes a freecell deal from the cells", () => {
    const state = board(FC, {
      cells: ["KS", "KH", null, null],
      foundation: [13, 13, 12, 12],
      tableau: ["", "", "", "", "", "", "", ""],
    });
    expect(autoCompleteMoves(state)?.length).toBe(2);
  });
});

describe("hints", () => {
  it("returns a legal, proven move from a solver line for a real freecell deal", () => {
    const state = newGame({ options: FC, seed: 12 });
    const found = hint(state);
    expect(found?.proven).toBe(true);
    expect(found && isLegal(state, found.move)).toBe(true);
    expect(found?.text).toBe(HINT_TEXT[found?.reason ?? "build"]);
  });

  it("follows hints to a win in freecell", () => {
    let state = newGame({ options: FC, seed: 6 });
    for (let i = 0; i < 300 && !isWon(state); i++) {
      const found = hint(state, 60000);
      expect(found).not.toBeNull();
      state = applyMove(state, (found as NonNullable<typeof found>).move) ?? state;
    }
    expect(isWon(state)).toBe(true);
  });

  it("falls back to a heuristic move when the budget is tiny", () => {
    const state = newGame({ options: defaultOptions("klondike"), seed: 2 });
    const found = hint(state, 1);
    expect(found).not.toBeNull();
    expect(found && isLegal(state, found.move)).toBe(true);
  });

  it("returns nothing when no move exists", () => {
    const stuck = board(FC, {
      tableau: ["9S", "9H", "9D", "9C", "7S", "7H", "7D", "7C"],
      cells: ["QS", "QH", "QD", "QC"],
    });
    expect(hint(stuck)).toBeNull();
  });

  it("explains a foundation move", () => {
    const found = hint(board(D1, { waste: "AS", tableau: ["KH"] }));
    expect(found?.reason).toBe("foundation");
  });

  it("explains a reveal and a spider deal", () => {
    const reveal = hint(board(D1, { tableau: ["KC", "7S", "6D"], down: [0, 0] }), 1);
    expect(reveal).not.toBeNull();
    const spider = hint(
      board(spiderOptions(1), {
        tableau: ["9C", "9C", "9C", "9C", "9C", "9C", "9C", "9C", "9C", "9C"],
        stock: "AS AS AS AS AS AS AS AS AS AS",
      }),
      1,
    );
    expect(spider?.reason).toBe("deal");
  });

  it("agrees with a full solve", () => {
    const deal = { options: FC, seed: 9 };
    expect(solveDeal(deal).status).toBe("winnable");
  });
});
