import { describe, expect, it } from "vitest";
import { applyMove, newGame, QUEUE_LENGTH, spawnCap } from "../src/index";
import { greedyPolicy, play, randomPolicy } from "./helpers/play";

describe("preview queue", () => {
  it("shows the next tile and a 2-tile preview", () => {
    expect(QUEUE_LENGTH).toBe(3);
    expect(newGame(11).queue).toHaveLength(3);
  });

  it("is determined by the seed alone", () => {
    for (const seed of [0, 1, 99, 4_000_000_000]) {
      expect(newGame(seed).queue).toEqual(newGame(seed).queue);
    }
  });

  it("shifts by one per move: the preview becomes the next tile", () => {
    for (let seed = 0; seed < 25; seed += 1) {
      const { states, events } = play(seed, randomPolicy(seed), 60);
      for (let i = 1; i < states.length; i += 1) {
        const before = states[i - 1];
        const after = states[i];
        expect(after?.queue.slice(0, 2)).toEqual(before?.queue.slice(1));
        const drop = events[i - 1]?.[0];
        expect(drop).toMatchObject({ type: "drop", tier: before?.queue[0] });
      }
    }
  });

  it("does not depend on where the tiles are dropped while the spawn cap is low", () => {
    let compared = 0;
    for (let seed = 0; seed < 40; seed += 1) {
      let a = newGame(seed);
      let b = newGame(seed);
      for (let i = 0; i < 12 && !a.over && !b.over; i += 1) {
        // Different columns, same seed: the tiles that come up are the same until a high fuse.
        if (spawnCap(a.highest) !== 3 || spawnCap(b.highest) !== 3) break;
        a = applyMove(a, i % 5).state;
        b = applyMove(b, (i * 3 + 1) % 5).state;
        if (spawnCap(a.highest) !== 3 || spawnCap(b.highest) !== 3) break;
        expect(a.queue).toEqual(b.queue);
        compared += 1;
      }
    }
    expect(compared).toBeGreaterThan(100);
  });

  it("gives the same tile sequence to the same moves, so a daily board is shared", () => {
    const first = play(77, greedyPolicy, 80);
    const second = play(77, greedyPolicy, 80);
    expect(first.states.map((s) => s.queue)).toEqual(second.states.map((s) => s.queue));
  });
});
