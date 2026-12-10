import { describe, expect, it } from "vitest";
import { applyMoveClock, chargedMs, deadlineFor, remainingNow } from "./clock";

const state = (over: Partial<Parameters<typeof applyMoveClock>[0]> = {}) => ({
  baseSeconds: 60,
  incrementSeconds: 2,
  ply: 4,
  mover: 10_000,
  turnStartedAt: 1_000_000,
  ...over,
});

describe("clock arithmetic", () => {
  it("charges elapsed time and then adds the increment exactly", () => {
    const out = applyMoveClock(state(), 1_003_500);
    expect(out).toEqual({ flagged: false, remainingMs: 10_000 - 3_500 + 2_000 });
  });

  it("flags at exactly zero remaining, not one millisecond earlier", () => {
    expect(applyMoveClock(state(), 1_009_999).flagged).toBe(false);
    expect(applyMoveClock(state(), 1_010_000).flagged).toBe(true);
    expect(applyMoveClock(state(), 1_010_001).flagged).toBe(true);
  });

  it("does not run before both sides moved (ply < 2) but still adds the increment", () => {
    const out = applyMoveClock(state({ ply: 1, mover: 60_000 }), 1_500_000);
    expect(out).toEqual({ flagged: false, remainingMs: 62_000 });
  });

  it("an untimed game never flags", () => {
    expect(applyMoveClock(state({ baseSeconds: 0, incrementSeconds: 0 }), 9e12).flagged).toBe(
      false,
    );
    expect(deadlineFor(0, 5, 0, 1000)).toBeNull();
  });

  it("lag credit is the reported excess, capped at 300 ms", () => {
    expect(chargedMs(1_000, 900)).toBe(900); // 100 ms credit
    expect(chargedMs(1_000, 100)).toBe(700); // credit capped at 300
    expect(chargedMs(1_000, 5_000)).toBe(1_000); // client claims longer than server saw
    expect(chargedMs(1_000, undefined)).toBe(1_000);
    expect(chargedMs(1_000, -5)).toBe(1_000);
  });

  it("the credit can save a move that arrived late by at most 300 ms", () => {
    // 10 000 ms left, move arrives 10 200 ms after the turn started, client says it took 9 800.
    expect(applyMoveClock(state(), 1_010_200, 9_800).flagged).toBe(false);
    // Arrives 10 400 ms later: even a 300 ms credit leaves 100 ms over.
    expect(applyMoveClock(state(), 1_010_400, 0).flagged).toBe(true);
  });

  it("remainingNow ignores credit and deadlines match it", () => {
    expect(remainingNow(state(), 1_004_000)).toBe(6_000);
    expect(deadlineFor(60, 4, 10_000, 1_000_000)).toBe(1_010_000);
    expect(deadlineFor(60, 1, 60_000, 1_000_000)).toBe(1_060_000);
  });
});
