import { describe, expect, it } from "vitest";
import { checkCoreContract, type GameCore, IllegalMoveError } from "../src/index";
import {
  type CounterOptions,
  type CounterSave,
  type CounterState,
  counterCore,
} from "./helpers/counter-core";

type Broken = GameCore<CounterState, 0 | 1 | 2, CounterSave, CounterOptions>;

describe("checkCoreContract", () => {
  it("passes a conforming core", () => {
    expect(checkCoreContract(counterCore)).toEqual([]);
    expect(checkCoreContract(counterCore, { seed: 9, maxMoves: 3 })).toEqual([]);
  });

  it("flags a core that mutates state", () => {
    const broken: Broken = {
      ...counterCore,
      applyMove(state, move) {
        const result = counterCore.applyMove(state, move);
        (state as { bonus: number }).bonus += 1;
        return result;
      },
    };
    expect(checkCoreContract(broken).join("\n")).toContain("mutated its input");
  });

  it("flags non-deterministic starts, bad ids, and saves that accept anything", () => {
    let calls = 0;
    const broken: Broken = {
      ...counterCore,
      gameId: "Bad Id",
      saveVersion: 0,
      newGame: (seed) => ({ total: 0, bonus: 0, rng: seed + calls++ }),
      validateSave: () => ({ ok: true, value: { version: 2, games: 0 } }),
    };
    const text = checkCoreContract(broken).join("\n");
    expect(text).toContain("not a slug");
    expect(text).toContain("saveVersion");
    expect(text).toContain("not deterministic");
    expect(text).toContain("validateSave accepted");
  });

  it("flags a replay that disagrees, bad decoding and bad daily seeds", () => {
    const broken: Broken = {
      ...counterCore,
      replay: () => ({ valid: true, finished: false, score: -1, best: -1, movesCount: 0 }),
      decodeMoves: () => ({ ok: true, moves: [] }),
      dailySeed: () => 5,
      isOver: () => true,
    };
    const text = checkCoreContract(broken, { maxMoves: 5 }).join("\n");
    expect(text).toContain("replay score differs");
    expect(text).toContain("decodeMoves accepted garbage");
    expect(text).toContain("dailySeed ignores the date");
    expect(text).toContain("dailySeed accepted an invalid date");
    expect(text).toContain("isOver disagrees");
  });

  it("flags a core that throws the wrong error for illegal moves", () => {
    const broken: Broken = {
      ...counterCore,
      applyMove(state, move) {
        if (![0, 1, 2].includes(move)) throw new Error("nope");
        return counterCore.applyMove(state, move);
      },
    };
    expect(checkCoreContract(broken).join("\n")).toContain("IllegalMoveError");
    expect(new IllegalMoveError().name).toBe("IllegalMoveError");
  });
});
