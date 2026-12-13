import { describe, expect, it } from "vitest";
import { MAX_MOVES_PER_GAME, replayWith } from "../src/index";
import { type CounterMove, counterCore } from "./helpers/counter-core";

describe("replayWith", () => {
  it("replays a finished game and reports the score", () => {
    const moves: CounterMove[] = Array(7).fill(2);
    const result = counterCore.replay(1, moves);
    expect(result.valid).toBe(true);
    expect(result.finished).toBe(true);
    expect(result.movesCount).toBe(7);
    expect(result.score).toBeGreaterThanOrEqual(21);
    expect(result).toEqual(counterCore.replay(1, moves));
  });

  it("replays an unfinished game", () => {
    const result = counterCore.replay(1, [0, 1]);
    expect(result).toMatchObject({ valid: true, finished: false, movesCount: 2 });
  });

  it("refuses illegal moves, moves after the end, bad seeds and absurd lengths", () => {
    expect(counterCore.replay(1, [5 as CounterMove])).toMatchObject({
      valid: false,
      reason: "illegal_move",
      movesCount: 0,
    });
    expect(counterCore.replay(1, [...Array(7).fill(2), 0] as CounterMove[])).toMatchObject({
      valid: false,
      reason: "move_after_end",
      movesCount: 7,
    });
    expect(counterCore.replay(-1, [])).toMatchObject({ valid: false, reason: "bad_seed" });
    expect(counterCore.replay(1.5, [])).toMatchObject({ valid: false, reason: "bad_seed" });
    expect(counterCore.replay(2 ** 32, [])).toMatchObject({ valid: false, reason: "bad_seed" });
    const long = Array(MAX_MOVES_PER_GAME + 1).fill(0) as CounterMove[];
    expect(counterCore.replay(1, long)).toMatchObject({ valid: false, reason: "too_long" });
  });

  it("treats a malformed move as illegal instead of crashing", () => {
    const exploding = {
      ...counterCore,
      applyMove: () => {
        throw new TypeError("boom");
      },
    };
    expect(replayWith(exploding, 1, [0])).toMatchObject({ valid: false, reason: "illegal_move" });
  });
});
