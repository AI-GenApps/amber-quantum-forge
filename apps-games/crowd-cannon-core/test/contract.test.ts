import {
  checkCoreContract,
  encodeInts,
  IllegalMoveError,
  MAX_ENCODED_LENGTH,
} from "@web-games/arcade-contract";
import { describe, expect, it } from "vitest";
import { createBattle } from "../src/battle";
import { createBot } from "../src/bots";
import { GAME_ID, MAX_MOVES, PLAYING, WON } from "../src/constants";
import {
  applyMove,
  bestOf,
  campaignSeed,
  core,
  DAILY_OPTIONS,
  dailySeed,
  isOver,
  legalMoves,
  levelOptions,
  newGame,
  replay,
  scoreOf,
  verifyClaim,
} from "../src/core";
import { expectedLoadout } from "../src/economy";
import { LEVELS } from "../src/levels";
import { dailyLoadout, generateDaily } from "../src/levels/daily";
import {
  decodeMoves,
  encodeMoves,
  isMove,
  type Move,
  packMove,
  recordMoves,
  unpackMove,
} from "../src/moves";
import { SAVE_VERSION } from "../src/save";
import { step } from "../src/step";
import type { Input } from "../src/types";

/** Plays a battle with the bot and returns the recorded log. */
const record = (id: number, seed: number, options = levelOptions(id, expectedLoadout(id))) => {
  const level = id === 0 ? generateDaily("2026-12-16") : LEVELS[id - 1];
  if (level === undefined) throw new Error("level");
  const loadout = id === 0 ? dailyLoadout(seed) : expectedLoadout(id);
  const b = createBattle(level, loadout, seed);
  const bot = createBot("sweep");
  const inputs: Input[] = [];
  while (b.status === PLAYING) {
    const input = bot(b);
    inputs.push(input);
    step(b, input);
  }
  return { moves: recordMoves(inputs), battle: b, options };
};

describe("arcade contract", () => {
  it("has the game id and save version", () => {
    expect(GAME_ID).toBe("crowd-cannon");
    expect(core.gameId).toBe("crowd-cannon");
    expect(core.saveVersion).toBe(SAVE_VERSION);
    expect(core.dailyOptions).toEqual({ mode: "daily" });
    expect(DAILY_OPTIONS).toBe(core.dailyOptions);
  });

  it("passes the conformance suite on campaign levels of every world", () => {
    for (const id of [1, 9, 20, 40, 52]) {
      const options = levelOptions(id, expectedLoadout(id));
      expect(checkCoreContract(core, { seed: campaignSeed(id), options }), `level ${id}`).toEqual(
        [],
      );
    }
    expect(checkCoreContract(core)).toEqual([]);
    expect(checkCoreContract(core, { seed: 77, options: { mode: "level", level: 5 } })).toEqual([]);
  });

  it("passes the conformance suite on the daily board", () => {
    for (const date of ["2026-12-16", "2026-12-17", "2027-01-05"]) {
      expect(
        checkCoreContract(core, { seed: dailySeed(date), options: DAILY_OPTIONS }),
        date,
      ).toEqual([]);
    }
  });

  it("derives the daily seed from the date and refuses bad dates", () => {
    expect(dailySeed("2026-12-16")).toBe(core.dailySeed("2026-12-16"));
    expect(dailySeed("2026-12-16")).not.toBe(dailySeed("2026-12-17"));
    expect(() => dailySeed("12/16/2026")).toThrow(RangeError);
  });

  it("applyMove never mutates its input, throws IllegalMoveError and stops at the end", () => {
    const state = newGame(1, levelOptions(1, expectedLoadout(1)));
    const before = JSON.stringify(state);
    const move: Move = { ticks: 31, aimX: 512, swap: false, fireChampion: false };
    const next = applyMove(state, move);
    expect(JSON.stringify(state)).toBe(before);
    expect(next.state.tick).toBe(31);
    expect(() => applyMove(state, { ...move, ticks: 0 })).toThrow(IllegalMoveError);
    expect(() => applyMove(state, { ...move, ticks: 32 })).toThrow(IllegalMoveError);
    expect(() => applyMove(state, { ...move, aimX: 1024 })).toThrow(IllegalMoveError);
    expect(() => applyMove(state, { ...move, aimX: 1.5 })).toThrow(IllegalMoveError);
    expect(() => applyMove(state, { ...move, swap: 1 } as unknown as Move)).toThrow(
      IllegalMoveError,
    );
    expect(() => applyMove(state, { ...move, extra: true } as unknown as Move)).toThrow(
      IllegalMoveError,
    );
    expect(() => applyMove(state, null as unknown as Move)).toThrow(IllegalMoveError);
    let over = state;
    while (!isOver(over)) over = applyMove(over, move).state;
    expect(legalMoves(over)).toEqual([]);
    expect(() => applyMove(over, move)).toThrow(IllegalMoveError);
    expect(legalMoves(state).length).toBeGreaterThan(0);
  });

  it("applyMove and replay agree move for move", () => {
    const { moves, battle } = record(12, campaignSeed(12));
    let state = newGame(campaignSeed(12), levelOptions(12, expectedLoadout(12)));
    for (const move of moves.slice(0, 80)) state = applyMove(state, move).state;
    const partial = replay(
      campaignSeed(12),
      moves.slice(0, 80),
      levelOptions(12, expectedLoadout(12)),
    );
    expect(partial.movesCount).toBe(80);
    expect(partial.finished).toBe(isOver(state));
    expect(partial.score).toBe(scoreOf(state));
    const full = replay(campaignSeed(12), moves, levelOptions(12, expectedLoadout(12)));
    expect(full).toMatchObject({ valid: true, finished: true, movesCount: moves.length });
    expect(full.score).toBe(scoreOf(battle));
    expect(full.best).toBe(bestOf(battle));
  });
});

describe("move encoding", () => {
  it("packs a move into 17 bits and back", () => {
    const move: Move = { ticks: 31, aimX: 1023, swap: true, fireChampion: true };
    expect(packMove(move)).toBe(131_070);
    expect(unpackMove(131_070)).toEqual(move);
    expect(unpackMove(packMove({ ticks: 1, aimX: 0, swap: false, fireChampion: false }))).toEqual({
      ticks: 1,
      aimX: 0,
      swap: false,
      fireChampion: false,
    });
    expect(encodeMoves([move])).toHaveLength(4);
  });

  it("round-trips recorded logs and rejects garbage", () => {
    const { moves } = record(20, campaignSeed(20));
    const encoded = encodeMoves(moves);
    expect(decodeMoves(encoded)).toEqual({ ok: true, moves });
    expect(encoded.length).toBeLessThan(MAX_ENCODED_LENGTH);
    for (const garbage of ["!!!", "g", "\u0000", "A@"]) expect(decodeMoves(garbage).ok).toBe(false);
    expect(decodeMoves("").ok && decodeMoves("").ok).toBe(true);
    expect(decodeMoves(encodeInts([131_072])).ok).toBe(false);
    expect(decodeMoves(encodeInts([31])).ok).toBe(false);
    expect(decodeMoves(encodeInts(Array.from({ length: MAX_MOVES + 1 }, () => 0))).ok).toBe(false);
    expect(decodeMoves(encodeInts(Array.from({ length: MAX_MOVES }, () => 0))).ok).toBe(true);
  });

  it("recordMoves holds the aim, splits on taps and at 31 ticks", () => {
    const hold = (n: number, aimX: number): Input[] =>
      Array.from({ length: n }, () => ({ aimX, fireChampion: false }));
    expect(recordMoves(hold(70, 5))).toEqual([
      { ticks: 31, aimX: 5, swap: false, fireChampion: false },
      { ticks: 31, aimX: 5, swap: false, fireChampion: false },
      { ticks: 8, aimX: 5, swap: false, fireChampion: false },
    ]);
    const tapped = recordMoves([...hold(2, 1), { aimX: 1, fireChampion: true }, ...hold(1, 1)]);
    expect(tapped.map((m) => [m.ticks, m.fireChampion])).toEqual([
      [2, false],
      [2, true],
    ]);
    expect(recordMoves([])).toEqual([]);
    expect(recordMoves(hold(5, 1)).every(isMove)).toBe(true);
  });
});

describe("replay validation", () => {
  const seed = campaignSeed(25);
  const options = levelOptions(25, expectedLoadout(25));
  const genuine = record(25, seed);
  const genuineScore = scoreOf(genuine.battle);

  it("accepts a genuine log and reproduces its score exactly", () => {
    expect(genuine.battle.status).toBe(WON);
    const result = replay(seed, genuine.moves, options);
    expect(result).toEqual({
      valid: true,
      finished: true,
      score: genuineScore,
      best: genuine.battle.endTick,
      movesCount: genuine.moves.length,
    });
    expect(genuineScore).toBeGreaterThan(1000);
    expect(verifyClaim(seed, encodeMoves(genuine.moves), genuineScore, options)).toEqual({
      ok: true,
      reason: "ok",
      score: genuineScore,
    });
  });

  it("rejects a claimed score that is higher, lower or invented", () => {
    const encoded = encodeMoves(genuine.moves);
    for (const claim of [genuineScore + 1, genuineScore - 1, 99_999, 0, -5]) {
      const check = verifyClaim(seed, encoded, claim, options);
      expect(check.ok).toBe(false);
    }
  });

  it("a tampered log does not reproduce the score", () => {
    const encoded = encodeMoves(genuine.moves);
    let different = 0;
    for (let i = 0; i < genuine.moves.length; i += 25) {
      const forged = genuine.moves.map((m, j) =>
        j === i ? { ...m, aimX: (m.aimX + 512) % 1024 } : m,
      );
      const result = replay(seed, forged, options);
      if (!result.valid || result.score !== genuineScore) different += 1;
      expect(
        verifyClaim(seed, encodeMoves(forged), genuineScore, options).ok &&
          result.score === genuineScore,
      ).toBe(result.score === genuineScore);
    }
    expect(different).toBeGreaterThan(0);
    // swapping the champion tap or stripping every tap changes the run too
    const noTaps = genuine.moves.map((m) => ({ ...m, fireChampion: false, swap: false }));
    expect(replay(seed, noTaps, options).score).not.toBe(genuineScore);
    expect(verifyClaim(seed + 1, encoded, genuineScore, options).ok).toBe(false);
    expect(
      verifyClaim(
        seed,
        encoded,
        genuineScore,
        levelOptions(25, { ...expectedLoadout(25), fire: 10 }),
      ).ok,
    ).toBe(false);
  });

  it("a cut-short log is not finished and is refused as a result", () => {
    const part = genuine.moves.slice(0, Math.floor(genuine.moves.length / 2));
    const result = replay(seed, part, options);
    expect(result).toMatchObject({ valid: true, finished: false, score: 0 });
    expect(verifyClaim(seed, encodeMoves(part), 5000, options).reason).toBe("unfinished");
  });

  it("moves after the run ended are refused", () => {
    const result = replay(seed, [...genuine.moves, genuine.moves[0] as Move], options);
    expect(result).toMatchObject({
      valid: false,
      reason: "move_after_end",
      movesCount: genuine.moves.length,
    });
  });

  it("malformed moves are illegal, too many are too long, bad seeds and options are refused", () => {
    const ok: Move = { ticks: 5, aimX: 5, swap: false, fireChampion: false };
    expect(replay(seed, [ok, { ...ok, ticks: 40 }], options)).toMatchObject({
      valid: false,
      reason: "illegal_move",
      movesCount: 1,
    });
    expect(replay(seed, [{ nope: 1 } as unknown as Move], options).reason).toBe("illegal_move");
    expect(
      replay(
        seed,
        Array.from({ length: MAX_MOVES + 1 }, () => ok),
        options,
      ).reason,
    ).toBe("too_long");
    expect(replay(-1, [ok], options).reason).toBe("bad_seed");
    expect(replay(1.5, [ok], options).reason).toBe("bad_seed");
    expect(replay(2 ** 32, [ok], options).reason).toBe("bad_seed");
    expect(replay(seed, [ok], { mode: "level", level: 99 }).reason).toBe("bad_seed");
    expect(replay(seed, [ok], { mode: "arena" }).reason).toBe("bad_seed");
    expect(replay(seed, [ok], { mode: "level", level: 1, fire: 11 }).reason).toBe("bad_seed");
    expect(verifyClaim(seed, "!!!", 1, options).reason).toBe("bad_encoding");
  });

  it("a lost run is valid but scores 0 and is never accepted as a result", () => {
    const lostOptions = levelOptions(30, expectedLoadout(30));
    const idleMove: Move = { ticks: 31, aimX: 512, swap: false, fireChampion: false };
    const idle: Move[] = [];
    let state = newGame(campaignSeed(30), lostOptions);
    while (!isOver(state)) {
      state = applyMove(state, idleMove).state;
      idle.push(idleMove);
    }
    const lost = replay(campaignSeed(30), idle, lostOptions);
    expect(lost).toMatchObject({ valid: true, finished: true, score: 0, best: 0 });
    expect(verifyClaim(campaignSeed(30), encodeMoves(idle), 1234, lostOptions).reason).toBe(
      "not_won",
    );
  });

  it("the daily replays from the date alone, with the shared loadout", () => {
    const date = "2026-12-16";
    const dseed = dailySeed(date);
    const daily = record(0, dseed);
    expect(daily.battle.status).toBe(WON);
    const result = replay(dseed, daily.moves, core.dailyOptions);
    expect(result.valid && result.finished).toBe(true);
    expect(result.score).toBe(scoreOf(daily.battle));
    expect(verifyClaim(dseed, encodeMoves(daily.moves), result.score, core.dailyOptions).ok).toBe(
      true,
    );
    expect(replay(dailySeed("2026-12-17"), daily.moves, core.dailyOptions).score).not.toBe(
      result.score,
    );
  });

  it("scores follow the design formula", () => {
    const b = genuine.battle;
    expect(genuineScore).toBe(
      1000 + Math.max(0, 7200 - b.endTick) + 5 * b.survivors + 1000 * b.stars + 50 * b.integrity,
    );
  });
});
