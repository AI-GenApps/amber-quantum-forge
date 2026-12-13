import {
  checkCoreContract,
  MAX_ENCODED_LENGTH,
  MAX_MOVES_PER_GAME,
} from "@web-games/arcade-contract";
import { describe, expect, it } from "vitest";
import {
  applyMove,
  bestOf,
  core,
  dailyOptions,
  dailySeed,
  decodeMoves,
  encodeMoves,
  GAME_ID,
  isOver,
  legalMoves,
  type Move,
  newGame,
  replay,
  scoreOf,
} from "../src/index";
import { LEFT, play, scrambled } from "./helpers";

const FIRST = (legal: readonly Move[]): Move => legal[0] as Move;

describe("determinism", () => {
  it("plays the same game for the same seed and moves", () => {
    for (const seed of [0, 1, 42, 4294967295]) {
      const a = play(seed, scrambled(3), 300);
      const b = play(seed, scrambled(3), 300);
      expect(a.final).toEqual(b.final);
      expect(a.moves).toEqual(b.moves);
    }
  });

  it("plays different games for different seeds", () => {
    expect(play(1, FIRST, 40).final).not.toEqual(play(2, FIRST, 40).final);
  });

  it("applies the same move to equal states with equal results", () => {
    const state = newGame(8);
    const move = legalMoves(state)[0] as Move;
    expect(applyMove(state, move)).toEqual(applyMove(JSON.parse(JSON.stringify(state)), move));
  });
});

describe("replay equals live play", () => {
  it("returns the live score, best, move count and finished flag", () => {
    for (const seed of [3, 17, 256, 90210]) {
      const live = play(seed, scrambled(seed), 1500);
      const result = replay(seed, live.moves);
      expect(result).toEqual({
        valid: true,
        finished: isOver(live.final),
        score: scoreOf(live.final),
        best: bestOf(live.final),
        movesCount: live.moves.length,
      });
    }
  });

  it("covers a finished game", () => {
    const live = play(11, scrambled(1), 20_000);
    expect(isOver(live.final)).toBe(true);
    expect(replay(11, live.moves)).toMatchObject({ valid: true, finished: true });
  });

  it("accepts an empty move list as an unfinished game", () => {
    expect(replay(5, [])).toEqual({
      valid: true,
      finished: false,
      score: 0,
      best: newGame(5).top,
      movesCount: 0,
    });
  });

  it("goes through the core object and the daily options the same way", () => {
    const live = play(21, FIRST, 80);
    expect(core.replay(21, live.moves, dailyOptions)).toEqual(replay(21, live.moves));
    expect(core.dailyOptions).toEqual({});
  });
});

describe("replay rejects what live play would", () => {
  const live = play(31, scrambled(2), 60);

  it("rejects an illegal swipe", () => {
    // A swipe that changes nothing: after LEFT on a fresh state, a second LEFT may be a no-op.
    let state = newGame(31);
    let spot = -1;
    const moves: Move[] = [];
    for (let i = 0; i < 100 && spot < 0; i += 1) {
      const legal = legalMoves(state);
      const dead = ([0, 1, 2, 3] as Move[]).find((m) => !legal.includes(m));
      if (dead !== undefined) spot = moves.length;
      const move = legal[0] as Move;
      if (dead !== undefined) {
        const result = replay(31, [...moves, dead]);
        expect(result).toMatchObject({
          valid: false,
          reason: "illegal_move",
          movesCount: moves.length,
        });
      }
      moves.push(move);
      state = applyMove(state, move).state;
    }
    expect(spot).toBeGreaterThanOrEqual(0);
  });

  it("rejects a move that is not a direction", () => {
    for (const bad of [4, -1, 1.5, "0", null]) {
      expect(replay(31, [bad as never]).reason).toBe("illegal_move");
    }
  });

  it("rejects a move after the game ended", () => {
    const done = play(31, scrambled(2), 20_000);
    expect(isOver(done.final)).toBe(true);
    expect(replay(31, [...done.moves, LEFT])).toMatchObject({
      valid: false,
      reason: "move_after_end",
    });
  });

  it("rejects a bad seed and an over-long list", () => {
    expect(replay(-1, live.moves).reason).toBe("bad_seed");
    expect(replay(1.5, live.moves).reason).toBe("bad_seed");
    expect(replay(2 ** 32, live.moves).reason).toBe("bad_seed");
    expect(
      replay(
        1,
        Array.from({ length: MAX_MOVES_PER_GAME + 1 }, () => LEFT),
      ).reason,
    ).toBe("too_long");
  });

  it("rejects the recorded moves on another seed's board once they stop being legal", () => {
    const long = play(31, scrambled(2), 400);
    const others = [32, 33, 34, 35, 36].map((seed) => replay(seed, long.moves));
    expect(others.some((r) => !r.valid || r.score !== scoreOf(long.final))).toBe(true);
  });
});

describe("move encoding", () => {
  it("round-trips a game", () => {
    const live = play(77, scrambled(9), 500);
    const encoded = encodeMoves(live.moves);
    expect(encoded).toHaveLength(live.moves.length);
    expect(decodeMoves(encoded)).toEqual({ ok: true, moves: live.moves });
    expect(core.decodeMoves(core.encodeMoves(live.moves))).toEqual({ ok: true, moves: live.moves });
  });

  it("rejects tampered encodings", () => {
    for (const bad of ["!!!", "\u0000", "g", "F", "ABCDe", "A A", "AB\n", "é"]) {
      expect(decodeMoves(bad).ok).toBe(false);
    }
    expect(decodeMoves("A".repeat(MAX_ENCODED_LENGTH + 1)).ok).toBe(false);
    // A letter that decodes to a number but is not one of the four swipes.
    expect(decodeMoves("E").ok).toBe(false);
  });

  it("detects a changed swipe: the tampered replay differs or is refused", () => {
    const live = play(41, scrambled(5), 200);
    const honest = replay(41, live.moves);
    let differing = 0;
    for (let i = 0; i < live.moves.length; i += 7) {
      const tampered = live.moves.slice();
      tampered[i] = (((tampered[i] as number) + 1) % 4) as Move;
      const result = replay(41, tampered);
      if (!result.valid || result.score !== honest.score || result.best !== honest.best)
        differing += 1;
    }
    expect(differing).toBeGreaterThan(0);
  });

  it("keeps a long game far below 20 KB", () => {
    const live = play(5, scrambled(4), 20_000);
    const encoded = encodeMoves(live.moves);
    expect(encoded.length).toBeLessThan(MAX_ENCODED_LENGTH);
    expect(encoded.length).toBeLessThan(20_000);
  });
});

describe("daily seed", () => {
  it("is stable and differs by date", () => {
    expect(dailySeed("2026-12-13")).toBe(dailySeed("2026-12-13"));
    expect(dailySeed("2026-12-13")).not.toBe(dailySeed("2026-12-14"));
    expect(core.dailySeed("2026-12-13")).toBe(dailySeed("2026-12-13"));
  });

  it("throws RangeError for anything but a UTC date", () => {
    for (const bad of ["2026-13-01", "13/12/2026", "", "2026-02-30"]) {
      expect(() => dailySeed(bad)).toThrow(RangeError);
    }
  });

  it("always gives a playable board", () => {
    for (let day = 1; day <= 28; day += 1) {
      const date = `2026-02-${String(day).padStart(2, "0")}`;
      const state = newGame(dailySeed(date));
      expect(legalMoves(state).length).toBeGreaterThan(0);
    }
  });
});

describe("arcade contract", () => {
  it("conforms for many seeds", () => {
    expect(core.gameId).toBe(GAME_ID);
    expect(GAME_ID).toBe("tide-tiles");
    for (let seed = 0; seed < 40; seed += 1) {
      expect(checkCoreContract(core, { seed: seed * 7919, maxMoves: 600 })).toEqual([]);
    }
    expect(checkCoreContract(core, { seed: dailySeed("2026-12-13"), maxMoves: 5000 })).toEqual([]);
  });
});
