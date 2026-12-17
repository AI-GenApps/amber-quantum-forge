import { describe, expect, it } from "vitest";
import { playRound } from "./rounds.testkit";

const ROUNDS = 300;

describe("64 dot bloom: balance of the start layout", () => {
  it("lets the first seat win between 35% and 65% of 300 seeded medium rounds", () => {
    let first = 0;
    let unfinished = 0;
    for (let seed = 1; seed <= ROUNDS; seed += 1) {
      const { winner } = playRound(seed, { p1: 2, p2: 2 });
      if (winner === "p1") first += 1;
      if (winner === "unfinished") unfinished += 1;
    }
    expect(unfinished).toBe(0);
    expect(first / ROUNDS).toBeGreaterThanOrEqual(0.35);
    expect(first / ROUNDS).toBeLessThanOrEqual(0.65);
  }, 300_000);

  it("is just as even when the second seat is the one that moves first", () => {
    let seatOne = 0;
    for (let seed = 1; seed <= 100; seed += 1) {
      if (playRound(seed, { p1: 2, p2: 2 }, "p2").winner === "p1") seatOne += 1;
    }
    expect(seatOne / 100).toBeGreaterThanOrEqual(0.3);
    expect(seatOne / 100).toBeLessThanOrEqual(0.7);
  }, 300_000);
});
