import { MAX_ENCODED_LENGTH, MAX_MOVES_PER_GAME } from "@web-games/arcade-contract";
import { describe, expect, it } from "vitest";
import {
  applyMove,
  bestOf,
  core,
  dailySeed,
  decodeMoves,
  encodeMoves,
  isOver,
  legalMoves,
  type Move,
  newGame,
  replay,
  scoreOf,
} from "../src/index";
import { playRandom } from "./helpers";

const finished = (seed: number) => playRandom(newGame(seed), seed);

describe("determinism", () => {
  it("gives the same states for the same seed and moves", () => {
    const a = finished(31);
    const b = finished(31);
    expect(b.moves).toEqual(a.moves);
    expect(JSON.stringify(b.states)).toBe(JSON.stringify(a.states));
    let replayed = newGame(31);
    for (const move of a.moves) replayed = applyMove(replayed, move).state;
    expect(replayed).toEqual(a.states.at(-1));
  });

  it("gives other boards for other seeds", () => {
    expect(finished(31).moves).not.toEqual(finished(32).moves);
    expect(core.newGame(31)).not.toEqual(core.newGame(32));
  });

  it("derives one stable daily seed per UTC date and rejects bad dates", () => {
    expect(dailySeed("2026-12-13")).toBe(dailySeed("2026-12-13"));
    expect(dailySeed("2026-12-13")).not.toBe(dailySeed("2026-12-14"));
    expect(core.dailySeed("2026-12-13")).toBe(dailySeed("2026-12-13"));
    expect(() => dailySeed("2026-02-30")).toThrow(RangeError);
    expect(() => dailySeed("today")).toThrow(RangeError);
    expect(core.dailyOptions).toEqual({});
  });

  it("always starts the daily board playable", () => {
    for (let day = 1; day <= 60; day += 1) {
      const date = new Date(Date.UTC(2026, 0, day)).toISOString().slice(0, 10);
      const state = newGame(dailySeed(date), core.dailyOptions);
      expect(isOver(state)).toBe(false);
      expect(legalMoves(state).length).toBeGreaterThan(0);
    }
  });
});

describe("replay equals live play", () => {
  it.each([1, 2, 3, 99, 4242])("replays the recorded game of seed %i", (seed) => {
    const live = finished(seed);
    const last = live.states.at(-1);
    if (last === undefined) throw new Error("no states");
    expect(isOver(last)).toBe(true);
    expect(replay(seed, live.moves)).toEqual({
      valid: true,
      finished: true,
      score: scoreOf(last),
      best: bestOf(last),
      movesCount: live.moves.length,
    });
    expect(core.replay(seed, live.moves)).toEqual(replay(seed, live.moves));
  });

  it("replays an unfinished game as unfinished", () => {
    const live = finished(5);
    const part = live.moves.slice(0, 10);
    const state = live.states[10];
    expect(replay(5, part)).toMatchObject({
      valid: true,
      finished: false,
      movesCount: 10,
      score: state ? scoreOf(state) : -1,
    });
    expect(replay(5, [])).toMatchObject({ valid: true, finished: false, score: 0, movesCount: 0 });
  });

  it("survives an encode and decode round trip", () => {
    const live = finished(77);
    const text = encodeMoves(live.moves);
    expect(text).toHaveLength(live.moves.length);
    const back = decodeMoves(text);
    expect(back).toEqual({ ok: true, moves: live.moves });
    expect(replay(77, back.ok ? back.moves : []).valid).toBe(true);
  });
});

describe("replay refuses what is not a real game", () => {
  const live = finished(12);

  it("rejects a move that changes nothing", () => {
    // Find a step where some direction is illegal and use it.
    const index = live.states.findIndex((s) => legalMoves(s).length < 6 && !isOver(s));
    const state = live.states[index];
    if (state === undefined) throw new Error("no state with an illegal direction");
    const bad = [0, 1, 2, 3, 4, 5].find((d) => !legalMoves(state).includes(d as Move)) as Move;
    const tampered = [...live.moves.slice(0, index), bad, ...live.moves.slice(index + 1)];
    expect(replay(12, tampered)).toMatchObject({
      valid: false,
      reason: "illegal_move",
      movesCount: index,
    });
  });

  it("rejects moves that are not directions", () => {
    for (const move of [6, -1, 99, 1.5, Number.NaN]) {
      expect(replay(12, [move as Move])).toMatchObject({ valid: false, reason: "illegal_move" });
    }
  });

  it("rejects a move after the game is over", () => {
    expect(replay(12, [...live.moves, 0])).toMatchObject({
      valid: false,
      reason: "move_after_end",
      movesCount: live.moves.length,
    });
  });

  it("rejects absurdly long move lists and bad seeds", () => {
    expect(replay(12, new Array(MAX_MOVES_PER_GAME + 1).fill(0))).toMatchObject({
      valid: false,
      reason: "too_long",
    });
    for (const seed of [-1, 1.5, 2 ** 32, Number.NaN]) {
      expect(replay(seed, [0])).toMatchObject({ valid: false, reason: "bad_seed" });
    }
  });

  it("accepts a swapped but legal move, and then the replay is the truth, not the original score", () => {
    const state = live.states[3];
    if (state === undefined) throw new Error("no state");
    const other = legalMoves(state).find((m) => m !== live.moves[3]);
    if (other === undefined) throw new Error("expected two legal moves");
    const swapped = [...live.moves.slice(0, 3), other];
    let expected = state;
    expected = applyMove(expected, other).state;
    expect(replay(12, swapped)).toMatchObject({
      valid: true,
      finished: false,
      score: scoreOf(expected),
      movesCount: 4,
    });
  });

  it("is a game of another day's board when replayed with that board's seed", () => {
    const a = dailySeed("2026-12-13");
    const b = dailySeed("2026-12-14");
    const game = playRandom(newGame(a), 1);
    expect(replay(a, game.moves).valid).toBe(true);
    const sameOnOther = replay(b, game.moves);
    const lastA = game.states.at(-1);
    expect(sameOnOther.valid && sameOnOther.score === (lastA ? scoreOf(lastA) : -1)).toBe(false);
  });
});

describe("move encoding", () => {
  it("uses one character per swipe", () => {
    expect(encodeMoves([])).toBe("");
    expect(encodeMoves([0, 1, 2, 3, 4, 5])).toBe("ABCDEF");
    expect(decodeMoves("")).toEqual({ ok: true, moves: [] });
  });

  it("holds 20000 swipes in 20000 characters, the most a submission may carry", () => {
    const moves = new Array<Move>(MAX_MOVES_PER_GAME).fill(5);
    const text = encodeMoves(moves);
    expect(text.length).toBe(MAX_ENCODED_LENGTH);
    expect(decodeMoves(text)).toMatchObject({ ok: true });
    expect(decodeMoves(`${text}A`).ok).toBe(false);
  });

  it("rejects tampered encodings", () => {
    for (const text of [
      "!!!", // foreign characters
      "\u0000",
      "G", // value 6 is not a direction
      "Ag", // cut short: 'g' promises more
      "gA", // 0 spelled in two characters
      "gB", // 32 is not a direction
      " A",
      "A ",
      "é",
    ]) {
      expect(decodeMoves(text).ok).toBe(false);
    }
    expect(decodeMoves(undefined as unknown as string).ok).toBe(false);
    expect(decodeMoves(42 as unknown as string).ok).toBe(false);
  });

  it("refuses to encode a move that is not a whole number", () => {
    expect(() => encodeMoves([-1 as Move])).toThrow(RangeError);
  });

  it("makes a tampered but well-formed string fail replay or change the outcome", () => {
    const game = finished(8);
    const text = encodeMoves(game.moves);
    const flipped = text.slice(0, -1) + (text.endsWith("A") ? "B" : "A");
    const decoded = decodeMoves(flipped);
    if (!decoded.ok) throw new Error("expected a well-formed string");
    const result = replay(8, decoded.moves);
    const truth = replay(8, game.moves);
    expect(result.valid && result.score === truth.score && result.finished).toBe(false);
  });
});
