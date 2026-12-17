import { describe, expect, it } from "vitest";
import {
  botFillDecision,
  botFillWaitMs,
  CHESS_BOT_FILL_POLICY,
  DEFAULT_RATING_WINDOW,
  groupTickets,
  LUDO_BOT_FILL_POLICY,
  type MatchTicket,
  NO_RATING_WINDOW,
  pickGroups,
  pickPairs,
  queueKey,
  ratingWindow,
} from "../src";

const ticket = (overrides: Partial<MatchTicket> & { id: string }): MatchTicket => ({
  gameId: "chess",
  queue: "chess|rated=false",
  subject: `subject-${overrides.id}`,
  rating: 1200,
  createdAtMs: 0,
  staked: false,
  rated: false,
  allowBots: true,
  ...overrides,
});

describe("queueKey", () => {
  it("is independent of parameter order", () => {
    expect(queueKey("chess", { tc: "5+0", rated: true })).toBe(
      queueKey("chess", { rated: true, tc: "5+0" }),
    );
  });

  it("separates different parameters", () => {
    expect(queueKey("chess", { rated: true })).not.toBe(queueKey("chess", { rated: false }));
    expect(queueKey("chess")).toBe("chess");
  });
});

describe("groupTickets", () => {
  it("buckets by queue, oldest first, without mutating the input", () => {
    const input = [
      ticket({ id: "c", queue: "a", createdAtMs: 30 }),
      ticket({ id: "a", queue: "a", createdAtMs: 10 }),
      ticket({ id: "b", queue: "b", createdAtMs: 20 }),
    ];
    const copy = [...input];
    const groups = groupTickets(input);
    expect([...groups.keys()].sort()).toEqual(["a", "b"]);
    expect(groups.get("a")?.map((t) => t.id)).toEqual(["a", "c"]);
    expect(input).toEqual(copy);
  });

  it("breaks age ties by id", () => {
    const groups = groupTickets([
      ticket({ id: "z", queue: "q", createdAtMs: 5 }),
      ticket({ id: "m", queue: "q", createdAtMs: 5 }),
    ]);
    expect(groups.get("q")?.map((t) => t.id)).toEqual(["m", "z"]);
  });
});

describe("ratingWindow", () => {
  it("starts at the base and widens by step every stepMs up to the cap", () => {
    const p = DEFAULT_RATING_WINDOW;
    expect(ratingWindow(p, 0)).toBe(100);
    expect(ratingWindow(p, 4_999)).toBe(100);
    expect(ratingWindow(p, 5_000)).toBe(150);
    expect(ratingWindow(p, 50_000)).toBe(600);
    expect(ratingWindow(p, 10 * 60_000)).toBe(1_000);
  });

  it("treats negative waits as zero", () => {
    expect(ratingWindow(DEFAULT_RATING_WINDOW, -10_000)).toBe(100);
  });

  it("rejects invalid policies instead of returning NaN", () => {
    const ok = DEFAULT_RATING_WINDOW;
    expect(() => ratingWindow({ ...ok, stepMs: 0 }, 1_000)).toThrow(RangeError);
    expect(() => ratingWindow({ ...ok, stepMs: -5 }, 1_000)).toThrow(RangeError);
    expect(() => ratingWindow({ ...ok, step: -1 }, 1_000)).toThrow(RangeError);
    expect(() => ratingWindow({ ...ok, max: ok.base - 1 }, 1_000)).toThrow(RangeError);
    expect(ratingWindow(NO_RATING_WINDOW, 1_000)).toBe(Number.POSITIVE_INFINITY);
  });
});

describe("pickPairs", () => {
  it("pairs the oldest tickets first", () => {
    const tickets = [
      ticket({ id: "3", createdAtMs: 3 }),
      ticket({ id: "1", createdAtMs: 1 }),
      ticket({ id: "2", createdAtMs: 2 }),
      ticket({ id: "4", createdAtMs: 4 }),
    ];
    const { pairs, unmatched } = pickPairs(tickets, DEFAULT_RATING_WINDOW, 10);
    expect(pairs.map((pair) => pair.map((t) => t.id))).toEqual([
      ["1", "2"],
      ["3", "4"],
    ]);
    expect(unmatched).toEqual([]);
  });

  it("never pairs a subject with itself", () => {
    const { pairs, unmatched } = pickPairs(
      [ticket({ id: "1", subject: "same" }), ticket({ id: "2", subject: "same", createdAtMs: 1 })],
      DEFAULT_RATING_WINDOW,
      10,
    );
    expect(pairs).toEqual([]);
    expect(unmatched.map((t) => t.id)).toEqual(["1", "2"]);
  });

  it("respects the rating window and widens it with waiting time", () => {
    const a = ticket({ id: "a", rating: 1000, createdAtMs: 0 });
    const b = ticket({ id: "b", rating: 1300, createdAtMs: 0 });
    expect(pickPairs([a, b], DEFAULT_RATING_WINDOW, 0).pairs).toEqual([]);
    // 300 apart needs 100 + 4 * 50 = 300: four steps of 5 s.
    expect(pickPairs([a, b], DEFAULT_RATING_WINDOW, 19_999).pairs).toEqual([]);
    expect(pickPairs([a, b], DEFAULT_RATING_WINDOW, 20_000).pairs).toHaveLength(1);
  });

  it("uses the larger of the two windows", () => {
    const old = ticket({ id: "old", rating: 1000, createdAtMs: 0 });
    const fresh = ticket({ id: "fresh", rating: 1300, createdAtMs: 20_000 });
    expect(pickPairs([old, fresh], DEFAULT_RATING_WINDOW, 20_000).pairs).toHaveLength(1);
  });

  it("skips an incompatible oldest ticket and pairs the rest", () => {
    const loner = ticket({ id: "loner", rating: 3000, createdAtMs: 0 });
    const x = ticket({ id: "x", rating: 1200, createdAtMs: 1 });
    const y = ticket({ id: "y", rating: 1210, createdAtMs: 2 });
    const { pairs, unmatched } = pickPairs([loner, x, y], DEFAULT_RATING_WINDOW, 3);
    expect(pairs.map((pair) => pair.map((t) => t.id))).toEqual([["x", "y"]]);
    expect(unmatched.map((t) => t.id)).toEqual(["loner"]);
  });

  it("ignores ratings with the no-window policy", () => {
    const { pairs } = pickPairs(
      [ticket({ id: "a", rating: 0 }), ticket({ id: "b", rating: 9999, createdAtMs: 1 })],
      NO_RATING_WINDOW,
      2,
    );
    expect(pairs).toHaveLength(1);
  });

  it("does not pair tickets of different queues", () => {
    const { pairs } = pickPairs(
      [ticket({ id: "a", queue: "q1" }), ticket({ id: "b", queue: "q2", createdAtMs: 1 })],
      NO_RATING_WINDOW,
      2,
    );
    expect(pairs).toEqual([]);
  });
});

describe("pickGroups", () => {
  it("forms full groups only", () => {
    const tickets = ["1", "2", "3", "4", "5"].map((id, i) => ticket({ id, createdAtMs: i }));
    const { groups, unmatched } = pickGroups(tickets, 4, NO_RATING_WINDOW, 10);
    expect(groups.map((g) => g.map((t) => t.id))).toEqual([["1", "2", "3", "4"]]);
    expect(unmatched.map((t) => t.id)).toEqual(["5"]);
  });

  it("rejects group sizes below two", () => {
    expect(() => pickGroups([], 1, NO_RATING_WINDOW, 0)).toThrow(RangeError);
    expect(() => pickGroups([], 2.5, NO_RATING_WINDOW, 0)).toThrow(RangeError);
  });
});

describe("botFillDecision", () => {
  const policy = LUDO_BOT_FILL_POLICY;

  it("waits until the jittered wait has elapsed", () => {
    const t = ticket({ id: "t1", createdAtMs: 1_000 });
    const wait = botFillWaitMs(t, policy);
    expect(botFillDecision(t, policy, 1_000 + wait - 1)).toMatchObject({
      fill: false,
      reason: "waiting",
    });
    expect(botFillDecision(t, policy, 1_000 + wait)).toMatchObject({ fill: true, reason: "ready" });
  });

  it("jitters inside the policy range and is deterministic per ticket", () => {
    const waits = new Set<number>();
    for (let i = 0; i < 200; i++) {
      const t = ticket({ id: `ticket-${i}` });
      const wait = botFillWaitMs(t, policy);
      expect(wait).toBeGreaterThanOrEqual(policy.minWaitMs);
      expect(wait).toBeLessThanOrEqual(policy.maxWaitMs);
      expect(botFillWaitMs(t, policy)).toBe(wait);
      waits.add(wait);
    }
    expect(waits.size).toBeGreaterThan(50);
  });

  it("uses the chess range for chess", () => {
    const wait = botFillWaitMs(ticket({ id: "c" }), CHESS_BOT_FILL_POLICY);
    expect(wait).toBeGreaterThanOrEqual(20_000);
    expect(wait).toBeLessThanOrEqual(35_000);
  });

  it("refuses staked tickets however long they wait", () => {
    const decision = botFillDecision(ticket({ id: "s", staked: true }), policy, 10 * 60_000);
    expect(decision).toEqual({ fill: false, reason: "staked" });
  });

  it("refuses rated tickets however long they wait", () => {
    const decision = botFillDecision(ticket({ id: "r", rated: true }), policy, 10 * 60_000);
    expect(decision).toEqual({ fill: false, reason: "rated" });
  });

  it("refuses staked tickets even when the policy and ticket allow bots", () => {
    const decision = botFillDecision(
      ticket({ id: "s2", staked: true, allowBots: true }),
      { enabled: true, minWaitMs: 0, maxWaitMs: 0 },
      1,
    );
    expect(decision.fill).toBe(false);
  });

  it("refuses when the queue or ticket disallows bots", () => {
    expect(botFillDecision(ticket({ id: "d" }), { ...policy, enabled: false }, 1e9)).toEqual({
      fill: false,
      reason: "disabled",
    });
    expect(botFillDecision(ticket({ id: "n", allowBots: false }), policy, 1e9)).toEqual({
      fill: false,
      reason: "bots_not_allowed",
    });
  });
});
