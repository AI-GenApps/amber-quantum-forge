import { describe, expect, it } from "vitest";
import {
  abandonDecision,
  CHESS_MISSED_TURN_POLICY,
  DEFAULT_ABANDON_POLICY,
  firstTurnDeadline,
  isDue,
  LUDO_MISSED_TURN_POLICY,
  LUDO_TURN_CLOCK,
  onMissedTurn,
  turnDeadline,
} from "../src";

describe("turn deadlines", () => {
  it("adds the turn length, and the grace on the first turn", () => {
    expect(turnDeadline(LUDO_TURN_CLOCK, 1_000)).toBe(31_000);
    expect(firstTurnDeadline(LUDO_TURN_CLOCK, 1_000)).toBe(46_000);
  });

  it("is due at and after the deadline, never when absent", () => {
    expect(isDue(100, 99)).toBe(false);
    expect(isDue(100, 100)).toBe(true);
    expect(isDue(null, 1e12)).toBe(false);
  });
});

describe("onMissedTurn", () => {
  const free = { botsAllowed: true, staked: false, rated: false };

  it("does nothing below the threshold", () => {
    expect(onMissedTurn(LUDO_MISSED_TURN_POLICY, 1, free)).toBe("none");
    expect(onMissedTurn(LUDO_MISSED_TURN_POLICY, 2, free)).toBe("none");
  });

  it("hands a free matchmaking seat to a bot after three misses", () => {
    expect(onMissedTurn(LUDO_MISSED_TURN_POLICY, 3, free)).toBe("takeover");
  });

  it("forfeits a private room seat after three misses (no bots)", () => {
    expect(onMissedTurn(LUDO_MISSED_TURN_POLICY, 3, { ...free, botsAllowed: false })).toBe(
      "forfeit",
    );
  });

  it("never lets a bot take over a staked match", () => {
    const staked = { ...free, staked: true };
    expect(onMissedTurn(LUDO_MISSED_TURN_POLICY, 3, staked)).toBe("forfeit");
    expect(onMissedTurn(LUDO_MISSED_TURN_POLICY, 10, staked)).toBe("forfeit");
  });

  it("never lets a bot take over a rated match", () => {
    expect(onMissedTurn(LUDO_MISSED_TURN_POLICY, 3, { ...free, rated: true })).toBe("forfeit");
  });

  it("forfeits a never-acted seat on a coin table at the first miss", () => {
    const ctx = { botsAllowed: false, staked: true, rated: false, neverActed: true };
    expect(onMissedTurn(LUDO_MISSED_TURN_POLICY, 1, ctx)).toBe("forfeit");
  });

  it("does not forfeit a never-acted seat early in an unstaked match", () => {
    expect(onMissedTurn(LUDO_MISSED_TURN_POLICY, 1, { ...free, neverActed: true })).toBe("none");
  });

  it("forfeits a chess seat on the first miss and never takes over", () => {
    expect(onMissedTurn(CHESS_MISSED_TURN_POLICY, 1, free)).toBe("forfeit");
  });

  it("rejects non-positive miss counts", () => {
    expect(() => onMissedTurn(LUDO_MISSED_TURN_POLICY, 0, free)).toThrow(RangeError);
    expect(() => onMissedTurn(LUDO_MISSED_TURN_POLICY, 1.5, free)).toThrow(RangeError);
  });
});

describe("abandonDecision", () => {
  const grace = DEFAULT_ABANDON_POLICY.graceMs;

  it("does nothing while connected or inside the grace window", () => {
    expect(
      abandonDecision(
        DEFAULT_ABANDON_POLICY,
        { disconnectedSinceMs: null, otherHumansConnected: true },
        1e9,
      ),
    ).toBe("none");
    expect(
      abandonDecision(
        DEFAULT_ABANDON_POLICY,
        { disconnectedSinceMs: 1_000, otherHumansConnected: true },
        1_000 + grace - 1,
      ),
    ).toBe("none");
  });

  it("forfeits the absentee when an opponent is still present", () => {
    expect(
      abandonDecision(
        DEFAULT_ABANDON_POLICY,
        { disconnectedSinceMs: 1_000, otherHumansConnected: true },
        1_000 + grace,
      ),
    ).toBe("forfeit");
  });

  it("abandons the match when nobody is left", () => {
    expect(
      abandonDecision(
        DEFAULT_ABANDON_POLICY,
        { disconnectedSinceMs: 1_000, otherHumansConnected: false },
        1_000 + grace,
      ),
    ).toBe("abandon");
  });
});
