import { MAX_ENCODED_LENGTH, MAX_MOVES_PER_GAME } from "@web-games/arcade-contract";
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
  newGame,
  replay,
  scoreOf,
} from "../src/index";
import { cornerBot, play, randomBot } from "./helpers";

describe("determinism", () => {
  it("same seed and moves give the same state, events and score", () => {
    const a = play(99);
    const b = play(99);
    expect(b.moves).toEqual(a.moves);
    expect(b.final).toEqual(a.final);
    expect(b.events).toEqual(a.events);
    expect(play(100).final).not.toEqual(a.final);
  });

  it("the state is plain JSON and survives a round trip mid-game", () => {
    const played = play(8, randomBot(8));
    const mid = played.states[Math.floor(played.states.length / 2)] as (typeof played.states)[0];
    const copy = JSON.parse(JSON.stringify(mid)) as typeof mid;
    expect(copy).toEqual(mid);
    const move = legalMoves(mid)[0] as number;
    expect(applyMove(copy, move)).toEqual(applyMove(mid, move));
  });
});

describe("replay equals live play", () => {
  it.each([1, 2, 3, 77, 4242])("seed %i", (seed) => {
    const played = play(seed);
    const result = replay(seed, played.moves);
    expect(result).toEqual({
      valid: true,
      finished: true,
      score: scoreOf(played.final),
      best: bestOf(played.final),
      movesCount: played.moves.length,
    });
    expect(core.replay(seed, played.moves, dailyOptions)).toEqual(result);
  });

  it("replays a game that is still in progress as unfinished", () => {
    const played = play(5, cornerBot, 30);
    expect(replay(5, played.moves)).toMatchObject({
      valid: true,
      finished: false,
      movesCount: 30,
      score: scoreOf(played.final),
    });
    expect(replay(5, [])).toEqual({
      valid: true,
      finished: false,
      score: 0,
      best: newGame(5).top,
      movesCount: 0,
    });
  });

  it("goes through encode and decode unchanged", () => {
    const played = play(12);
    const encoded = encodeMoves(played.moves);
    expect(encoded).toHaveLength(played.moves.length);
    const decoded = decodeMoves(encoded);
    expect(decoded).toEqual({ ok: true, moves: played.moves });
    expect(replay(12, decoded.ok ? decoded.moves : [])).toMatchObject({
      valid: true,
      finished: true,
    });
  });

  it("keeps the encoding of a long game far below the 20 KB limit", () => {
    const played = play(21, cornerBot, 3000);
    expect(encodeMoves(played.moves).length).toBeLessThanOrEqual(3000);
    expect(encodeMoves(new Array(MAX_MOVES_PER_GAME).fill(3)).length).toBeLessThanOrEqual(
      MAX_ENCODED_LENGTH,
    );
  });
});

describe("replay refuses cheating", () => {
  const played = play(31);

  it("rejects a move that does not slide anything", () => {
    // Find the first step where some direction is illegal and insert exactly that move.
    const index = played.states.findIndex((state) => legalMoves(state).length < 4);
    const illegal = [0, 1, 2, 3].find(
      (m) => !legalMoves(played.states[index] as never).includes(m),
    ) as number;
    const forged = [...played.moves.slice(0, index), illegal, ...played.moves.slice(index)];
    expect(replay(31, forged)).toMatchObject({
      valid: false,
      reason: "illegal_move",
      movesCount: index,
    });
  });

  it("rejects out-of-range, fractional and non-numeric moves", () => {
    for (const bad of [-1, 4, 99, 0.5, Number.NaN, "1", null]) {
      const result = replay(31, [bad as never]);
      expect(result).toMatchObject({ valid: false, reason: "illegal_move" });
    }
  });

  it("rejects a move after the game is over", () => {
    const first = played.moves[0] as number;
    expect(replay(31, [...played.moves, first])).toMatchObject({
      valid: false,
      reason: "move_after_end",
    });
    expect(isOver(played.final)).toBe(true);
  });

  it("rejects a bad seed and an over-long list", () => {
    expect(replay(-1, [])).toMatchObject({ valid: false, reason: "bad_seed" });
    expect(replay(1.5, [])).toMatchObject({ valid: false, reason: "bad_seed" });
    expect(replay(2 ** 32, [])).toMatchObject({ valid: false, reason: "bad_seed" });
    expect(replay(1, new Array(MAX_MOVES_PER_GAME + 1).fill(0))).toMatchObject({
      valid: false,
      reason: "too_long",
    });
  });

  it("a game recorded on another seed does not replay on this one, unless it is lucky", () => {
    let rejected = 0;
    for (let seed = 1000; seed < 1040; seed += 1) {
      if (!replay(seed, played.moves).valid) rejected += 1;
    }
    expect(rejected).toBeGreaterThan(30);
  });

  it("a move changed in the middle either becomes illegal or scores what its own replay scores", () => {
    const forged = [...played.moves];
    forged[10] = ((forged[10] as number) + 1) % 4;
    const result = replay(31, forged);
    if (result.valid) {
      let state = newGame(31);
      for (const move of forged) state = applyMove(state, move).state;
      expect(result.score).toBe(scoreOf(state));
    } else {
      expect(["illegal_move", "move_after_end"]).toContain(result.reason);
    }
  });
});

describe("move encoding", () => {
  it("writes one character per swipe", () => {
    expect(encodeMoves([0, 1, 2, 3])).toBe("ABCD");
  });

  it("rejects garbage, truncated codes and moves that are not a direction", () => {
    for (const bad of ["!!!", "\u0000", "g", "E", "BCDE", " ", "AB C"]) {
      expect(decodeMoves(bad).ok).toBe(false);
    }
    expect(decodeMoves("").ok).toBe(true);
    expect(decodeMoves("A".repeat(MAX_ENCODED_LENGTH + 1)).ok).toBe(false);
    expect(decodeMoves(5 as never).ok).toBe(false);
  });

  it("a tampered encoding of a real game is rejected or replays differently", () => {
    const played = play(14);
    const encoded = encodeMoves(played.moves);
    const flipped = `${encoded.slice(0, 5)}${encoded[5] === "A" ? "B" : "A"}${encoded.slice(6)}`;
    const decoded = decodeMoves(flipped);
    expect(decoded.ok).toBe(true);
    const result = replay(14, decoded.ok ? decoded.moves : []);
    expect(flipped).not.toBe(encoded);
    if (result.valid) {
      let state = newGame(14);
      for (const move of decoded.ok ? decoded.moves : []) state = applyMove(state, move).state;
      expect(result.score).toBe(scoreOf(state)); // whatever it replays to, the server scores THAT
    }
    const truncated = decodeMoves(encoded.slice(0, -1));
    expect(replay(14, truncated.ok ? truncated.moves : [])).toMatchObject({ finished: false });
  });
});

describe("daily seed", () => {
  it("is stable per date and differs between dates", () => {
    expect(dailySeed("2026-12-13")).toBe(dailySeed("2026-12-13"));
    expect(dailySeed("2026-12-13")).toBe(core.dailySeed("2026-12-13"));
    expect(dailySeed("2026-12-13")).not.toBe(dailySeed("2026-12-14"));
    expect(GAME_ID).toBe("element-forge");
  });

  it("rejects anything that is not a UTC date", () => {
    for (const bad of ["2026-13-01", "today", "2026-2-3", ""]) {
      expect(() => dailySeed(bad)).toThrow(RangeError);
    }
  });

  it("makes every daily board playable for a long stretch of dates", () => {
    for (let day = 0; day < 60; day += 1) {
      const date = new Date(Date.UTC(2026, 0, 1 + day)).toISOString().slice(0, 10);
      const state = newGame(dailySeed(date));
      expect(isOver(state)).toBe(false);
      const played = play(dailySeed(date), randomBot(day), 30);
      expect(played.moves.length).toBeGreaterThan(5);
    }
  });

  it("uses the same board for every player of the day", () => {
    const seed = dailySeed("2026-12-13");
    expect(core.newGame(seed, dailyOptions)).toEqual(newGame(seed));
  });
});
