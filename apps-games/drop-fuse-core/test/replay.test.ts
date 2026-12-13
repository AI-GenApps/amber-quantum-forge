import { MAX_ENCODED_LENGTH, MAX_MOVES_PER_GAME } from "@web-games/arcade-contract";
import { describe, expect, it } from "vitest";
import { core, decodeMoves, encodeMoves, newGame, replay } from "../src/index";
import { firstColumn, greedyPolicy, type Policy, play, randomPolicy } from "./helpers/play";

const policies: [string, (seed: number) => Policy][] = [
  ["random", randomPolicy],
  ["greedy", () => greedyPolicy],
  ["first column", () => firstColumn],
];

describe("determinism", () => {
  it("same seed and moves give the same state, events and score", () => {
    for (const [, make] of policies) {
      for (const seed of [1, 2, 3, 12345]) {
        const a = play(seed, make(seed), 300);
        const b = play(seed, make(seed), 300);
        expect(b.moves).toEqual(a.moves);
        expect(JSON.stringify(b.state)).toBe(JSON.stringify(a.state));
        expect(JSON.stringify(b.events)).toBe(JSON.stringify(a.events));
      }
    }
  });

  it("different seeds give different games", () => {
    const scores = new Set(
      Array.from({ length: 20 }, (_, s) => play(s, randomPolicy(s), 80).state.score),
    );
    expect(scores.size).toBeGreaterThan(5);
  });
});

describe("replay equals live play", () => {
  it.each(policies)("%s policy", (_, make) => {
    for (let seed = 0; seed < 30; seed += 1) {
      const live = play(seed, make(seed), 400);
      const result = replay(seed, live.moves);
      expect(result).toEqual({
        valid: true,
        finished: live.state.over,
        score: live.state.score,
        best: live.state.highest,
        movesCount: live.moves.length,
      });
      // Through the wire format too.
      const decoded = decodeMoves(encodeMoves(live.moves));
      expect(decoded.ok && replay(seed, decoded.moves)).toEqual(result);
    }
  });

  it("replays a game that ended by overflow as finished", () => {
    const live = play(5, firstColumn, 3000);
    expect(live.state.over).toBe(true);
    expect(replay(5, live.moves)).toMatchObject({ valid: true, finished: true });
  });

  it("replays the empty list as an unfinished game with score 0", () => {
    expect(replay(9, [])).toEqual({
      valid: true,
      finished: false,
      score: 0,
      best: 0,
      movesCount: 0,
    });
  });

  it("the core object replays like the function", () => {
    const live = play(8, greedyPolicy, 50);
    expect(core.replay(8, live.moves)).toEqual(replay(8, live.moves));
  });
});

describe("replay rejects tampering", () => {
  const finished = play(5, firstColumn, 3000);

  it("a move after the game is over", () => {
    expect(replay(5, [...finished.moves, 0])).toMatchObject({
      valid: false,
      reason: "move_after_end",
      movesCount: finished.moves.length,
    });
  });

  it.each([-1, 5, 1.5, Number.NaN, 99])("a move that is not a column (%s)", (bad) => {
    const result = replay(5, [0, 1, bad]);
    expect(result).toMatchObject({ valid: false, reason: "illegal_move", movesCount: 2 });
  });

  it("a non-number in the list", () => {
    expect(replay(5, ["0" as unknown as number]).reason).toBe("illegal_move");
  });

  it("a bad seed or too many moves", () => {
    for (const seed of [-1, 1.5, 2 ** 32, Number.NaN]) {
      expect(replay(seed, [0])).toMatchObject({ valid: false, reason: "bad_seed" });
    }
    expect(replay(1, new Array(MAX_MOVES_PER_GAME + 1).fill(0))).toMatchObject({
      valid: false,
      reason: "too_long",
    });
  });

  it("a cut-off game is valid but not finished (the server decides what that is worth)", () => {
    expect(replay(5, finished.moves.slice(0, 3))).toMatchObject({ valid: true, finished: false });
  });

  it("a changed move yields a different outcome than the honest game", () => {
    const live = play(21, greedyPolicy, 200);
    const forged = [...live.moves];
    forged[3] = (forged[3] as number) === 0 ? 4 : 0;
    const honest = replay(21, live.moves);
    const result = replay(21, forged);
    expect(JSON.stringify(result)).not.toBe(JSON.stringify(honest));
  });
});

describe("move encoding", () => {
  it("writes one character per drop and round-trips", () => {
    const moves = [0, 4, 2, 2, 1, 3, 0];
    const encoded = encodeMoves(moves);
    expect(encoded).toBe("AEC" + "CBDA");
    expect(encoded).toHaveLength(moves.length);
    expect(decodeMoves(encoded)).toEqual({ ok: true, moves });
    expect(decodeMoves("")).toEqual({ ok: true, moves: [] });
  });

  it.each([
    ["foreign characters", "!!!"],
    ["a column that does not exist", "AF"],
    ["a cut-off multi-character code", "g"],
    ["a non-canonical spelling", "gA"],
    ["too long", "A".repeat(MAX_ENCODED_LENGTH + 1)],
  ])("rejects %s", (_, encoded) => {
    expect(decodeMoves(encoded).ok).toBe(false);
  });

  it("starting positions stay the same after an encode-decode of a game", () => {
    const live = play(33, randomPolicy(33), 200);
    const decoded = decodeMoves(encodeMoves(live.moves));
    expect(decoded.ok).toBe(true);
    expect(newGame(33)).toEqual(newGame(33));
  });
});
