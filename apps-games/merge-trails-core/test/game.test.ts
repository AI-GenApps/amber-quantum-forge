import {
  dailySeedFor,
  fnv1a,
  IllegalMoveError,
  MAX_ENCODED_LENGTH,
  MAX_MOVES_PER_GAME,
} from "@web-games/arcade-contract";
import { describe, expect, it } from "vitest";
import {
  applyMove,
  core,
  DAILY_SIZE,
  dailyOptions,
  dailySeed,
  decodeMoves,
  encodeMoves,
  generateDailyBoard,
  ICE,
  isOver,
  KEY,
  LOCK,
  legalMoves,
  levelSeed,
  MOVE_CAP,
  newGame,
  replay,
  STONE,
  type State,
} from "../src/index";
import { type Played, randomGame } from "./helpers";

const count = (cells: readonly number[], kind: number) => cells.filter((c) => c === kind).length;
const json = (value: unknown) => JSON.stringify(value);

describe("newGame", () => {
  it("defaults to a 4x4 endless game with two starting tiles", () => {
    const state = newGame(1);
    expect(state).toMatchObject({
      mode: "endless",
      level: 0,
      size: 4,
      moves: 0,
      score: 0,
      status: "playing",
    });
    expect(state.cells.filter((c) => c > 0)).toHaveLength(2);
    expect(newGame(1, { mode: "endless", size: 5 }).size).toBe(5);
    expect(newGame(1, { mode: "endless", size: 5 }).cells).toHaveLength(25);
  });

  it("starts a level on its map", () => {
    const state = newGame(levelSeed(9), { mode: "level", level: 9 });
    expect(state).toMatchObject({ mode: "level", level: 9, size: 4, moves: 0, stars: 0 });
    expect(count(state.cells, ICE)).toBe(2);
  });

  it("starts the daily board as 5x5 with stones, ice, one lock and one key", () => {
    const state = newGame(dailySeed("2026-12-13"), dailyOptions);
    expect(state.mode).toBe("daily");
    expect(state.size).toBe(DAILY_SIZE);
    expect([2, 3]).toContain(count(state.cells, STONE));
    expect(count(state.cells, ICE)).toBe(2);
    expect(count(state.cells, LOCK)).toBe(1);
    expect(count(state.cells, KEY)).toBe(1);
    expect(state.cells.filter((c) => c >= 1 && c <= 2)).toHaveLength(2);
  });

  it("refuses options it does not know", () => {
    for (const options of [
      { mode: "level" },
      { mode: "level", level: 0 },
      { mode: "level", level: 41 },
      { mode: "level", level: 2.5 },
      { mode: "endless", size: 3 },
      { mode: "endless", size: 6 },
      { mode: "arcade" },
    ]) {
      expect(() => newGame(1, options as never)).toThrow(RangeError);
    }
  });

  it("is deterministic and depends on the seed", () => {
    expect(json(newGame(42))).toBe(json(newGame(42)));
    expect(json(newGame(42))).not.toBe(json(newGame(43)));
    expect(json(newGame(5, dailyOptions))).toBe(json(newGame(5, dailyOptions)));
    expect(json(newGame(5, dailyOptions))).not.toBe(json(newGame(6, dailyOptions)));
  });
});

describe("determinism and replay", () => {
  const games: Played[] = [
    randomGame(11, {}, 400),
    randomGame(12, { mode: "endless", size: 5 }, 400),
    randomGame(13, dailyOptions, 400),
    randomGame(levelSeed(5), { mode: "level", level: 5 }, 400),
  ];

  it("same seed and moves give the same state every time", () => {
    for (const g of games) {
      let a = newGame(g.seed, g.options);
      let b = newGame(g.seed, g.options);
      for (const move of g.moves) {
        a = applyMove(a, move).state;
        b = applyMove(b, move).state;
      }
      expect(json(a)).toBe(json(b));
      expect(json(a)).toBe(json(g.states.at(-1)));
    }
  });

  it("replay of a recorded game equals live play", () => {
    for (const g of games) {
      const last = g.states.at(-1) as State;
      expect(replay(g.seed, g.moves, g.options)).toEqual({
        valid: true,
        finished: isOver(last),
        score: last.score,
        best: last.best,
        movesCount: g.moves.length,
      });
      expect(core.replay(g.seed, g.moves, g.options).score).toBe(last.score);
    }
  });

  it("replay agrees with the core's finished flag for a game played to the end", () => {
    const g = randomGame(21, dailyOptions, 5000);
    expect(isOver(g.states.at(-1) as State)).toBe(true);
    expect(replay(g.seed, g.moves, g.options).finished).toBe(true);
  });

  it("rejects an illegal move, wherever it is", () => {
    const g = randomGame(14, dailyOptions, 400);
    for (const at of [0, Math.floor(g.moves.length / 2), g.moves.length - 1]) {
      const state = g.states[at] as State;
      const illegal = [0, 1, 2, 3].find((d) => !legalMoves(state).includes(d));
      if (illegal === undefined) continue;
      const tampered = [...g.moves.slice(0, at), illegal, ...g.moves.slice(at + 1)];
      expect(replay(g.seed, tampered, g.options)).toMatchObject({
        valid: false,
        reason: "illegal_move",
        movesCount: at,
      });
    }
  });

  it("rejects moves that are not directions", () => {
    for (const bad of [4, -1, 1.5, Number.NaN, "1", null]) {
      expect(replay(1, [bad as never], {}).reason).toBe("illegal_move");
    }
  });

  it("rejects a move after the game ended", () => {
    const g = randomGame(22, dailyOptions, 5000);
    expect(replay(g.seed, [...g.moves, 0], g.options)).toMatchObject({
      valid: false,
      reason: "move_after_end",
    });
  });

  it("rejects an over-long move list, a bad seed and options newGame refuses", () => {
    expect(replay(1, new Array(MAX_MOVES_PER_GAME + 1).fill(0), {}).reason).toBe("too_long");
    for (const seed of [-1, 1.5, 2 ** 32, Number.NaN]) {
      expect(replay(seed, [0], {}).reason).toBe("bad_seed");
    }
    expect(replay(1, [0], { mode: "level", level: 99 })).toMatchObject({
      valid: false,
      reason: "bad_seed",
    });
    expect(replay(1, [], { mode: "endless", size: 9 })).toMatchObject({ valid: false });
  });

  it("an empty move list is a valid unfinished game", () => {
    expect(replay(3, [], {})).toMatchObject({
      valid: true,
      finished: false,
      score: 0,
      movesCount: 0,
    });
  });

  it("moves played on one day's board are almost never valid on another's", () => {
    const g = randomGame(dailySeed("2026-12-13"), dailyOptions, 5000);
    const other = replay(dailySeed("2026-12-14"), g.moves, dailyOptions);
    expect(other.valid && other.score === (g.states.at(-1) as State).score).toBe(false);
  });
});

describe("move encoding", () => {
  it("round-trips and uses one character per swipe", () => {
    const moves = [0, 1, 2, 3, 3, 2, 1, 0];
    expect(encodeMoves(moves)).toBe("ABCDDCBA");
    expect(decodeMoves("ABCDDCBA")).toEqual({ ok: true, moves });
    expect(decodeMoves("")).toEqual({ ok: true, moves: [] });
  });

  it("rejects tampered encodings", () => {
    for (const bad of [
      "E",
      "ABCE",
      "g",
      "A B",
      "!!!",
      "\u0000",
      "gA",
      "A".repeat(MAX_ENCODED_LENGTH + 1),
    ]) {
      expect(decodeMoves(bad).ok).toBe(false);
    }
  });

  it("keeps the longest possible game far below the 20 000 character limit", () => {
    expect(MOVE_CAP).toBeLessThan(MAX_ENCODED_LENGTH);
    expect(encodeMoves(new Array(MOVE_CAP).fill(3))).toHaveLength(MOVE_CAP);
  });

  it("throws for a move that is not a code", () => {
    expect(() => encodeMoves([-1])).toThrow(RangeError);
  });
});

describe("daily board", () => {
  it("has a stable seed per date and rejects bad dates", () => {
    expect(dailySeed("2026-12-13")).toBe(dailySeedFor("merge-trails", "2026-12-13"));
    expect(dailySeed("2026-12-13")).toBe(fnv1a("merge-trails:daily:2026-12-13"));
    expect(dailySeed("2026-12-13")).not.toBe(dailySeed("2026-12-14"));
    expect(core.dailySeed("2026-12-13")).toBe(dailySeed("2026-12-13"));
    expect(() => dailySeed("2026-02-30")).toThrow(RangeError);
    expect(() => dailySeed("tomorrow")).toThrow(RangeError);
  });

  it("is always playable and holds the same pieces, for 800 days", () => {
    for (let day = 0; day < 800; day += 1) {
      const date = new Date(Date.UTC(2026, 0, 1 + day)).toISOString().slice(0, 10);
      const state = newGame(dailySeed(date), dailyOptions);
      expect(state.status).toBe("playing");
      expect(legalMoves(state).length).toBeGreaterThan(0);
      expect(count(state.cells, ICE)).toBe(2);
      expect(count(state.cells, LOCK)).toBe(1);
      expect(count(state.cells, KEY)).toBe(1);
      expect(state.cells).toHaveLength(25);
    }
  });

  it("generates the same board for the same seed", () => {
    expect(generateDailyBoard(77)).toEqual(generateDailyBoard(77));
    expect(generateDailyBoard(77)).not.toEqual(generateDailyBoard(78));
  });

  it("can be played to the end and replayed", () => {
    const g = randomGame(dailySeed("2026-12-13"), dailyOptions, 5000);
    expect(replay(g.seed, g.moves, dailyOptions).valid).toBe(true);
    expect(() => applyMove(g.states.at(-1) as State, 0)).toThrow(IllegalMoveError);
  });
});
