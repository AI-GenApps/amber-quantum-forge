import { describe, expect, it } from "vitest";
import { newGame } from "../src/deal";
import { isWon } from "../src/game";
import { replay } from "../src/replay";
import { solveDeal, solveState } from "../src/solver";
import { defaultOptions, freecellOptions, klondikeOptions, spiderOptions } from "../src/types";
import { board } from "./helpers/build";

describe("solver", () => {
  it("solves every deal in a 200 deal freecell sample with a replay-checked line", () => {
    const options = freecellOptions();
    let unsolved = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const deal = { options, seed };
      const result = solveDeal(deal);
      if (result.status !== "winnable") {
        unsolved++;
        continue;
      }
      const check = replay(deal, result.moves);
      expect(check.ok && check.won).toBe(true);
    }
    expect(unsolved).toBe(0);
  }, 120000);

  it.each([
    ["klondike draw 1", klondikeOptions(1)],
    ["klondike draw 3", klondikeOptions(3)],
    ["spider 1 suit", spiderOptions(1)],
    ["spider 2 suits", spiderOptions(2)],
  ])(
    "%s: never reports winnable without a solution that replays to a win",
    (_name, options) => {
      let winnable = 0;
      for (let seed = 1; seed <= 12; seed++) {
        const deal = { options, seed };
        const result = solveDeal(deal, { budget: 60000 });
        expect(["winnable", "unwinnable", "unknown"]).toContain(result.status);
        if (result.status === "winnable") {
          winnable++;
          const check = replay(deal, result.moves);
          expect(check.ok && check.won).toBe(true);
        } else {
          expect(result.moves).toEqual([]);
        }
      }
      expect(winnable).toBeGreaterThan(0);
    },
    120000,
  );

  it("returns unknown when the node budget is too small", () => {
    const result = solveDeal({ options: defaultOptions("klondike"), seed: 2 }, { budget: 3 });
    expect(result.status).toBe("unknown");
    expect(result.moves).toEqual([]);
  });

  it("proves a dead deal unwinnable by exhausting the search", () => {
    const dead = board(klondikeOptions(1), { tableau: ["KH", "KS"], waste: "2C", stock: "3C" });
    expect(solveState(dead).status).toBe("unwinnable");
    const freecellDead = board(freecellOptions(), {
      tableau: ["9S", "9H", "9D", "9C", "7S", "7H", "7D", "7C"],
      cells: ["QS", "QH", "QD", "QC"],
    });
    expect(solveState(freecellDead).status).toBe("unwinnable");
  });

  it("reports a won state as winnable with no moves", () => {
    const won = board(klondikeOptions(1), { foundation: [13, 13, 13, 13] });
    expect(isWon(won)).toBe(true);
    expect(solveState(won)).toEqual({ status: "winnable", moves: [], nodes: 0 });
  });

  it("solves a nearly finished spider position", () => {
    const state = board(spiderOptions(1), {
      tableau: ["KS QS JS 10S 9S 8S 7S 6S 5S", "4S 3S 2S AS"],
      foundation: [3, 3, 3, 3, 3, 3, 3],
    });
    const result = solveState(state);
    expect(result.status).toBe("winnable");
    expect(result.moves.length).toBeGreaterThan(0);
  });

  it("is deterministic", () => {
    const deal = { options: spiderOptions(1), seed: 3 };
    expect(solveDeal(deal, { budget: 40000 })).toEqual(solveDeal(deal, { budget: 40000 }));
    expect(newGame(deal)).toEqual(newGame(deal));
  });
});
