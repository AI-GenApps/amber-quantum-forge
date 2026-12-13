import { dailyDeal, decodeMoves, encodeMoves, parseDate } from "@web-games/solitaire-core";
import { describe, expect, it } from "vitest";
import { build, dailySeed, dailySolution, NOW, result, TODAY, YESTERDAY } from "./test-helpers";

const submit = (
  h: ReturnType<typeof build>,
  uid: string,
  moves: string,
  extra: Record<string, unknown> = {},
) =>
  h.call(uid, "POST", "/daily/result", {
    date: TODAY,
    variant: "klondike",
    moves,
    timeMs: 90_000,
    ...extra,
  });

describe("POST /daily/result", () => {
  it.each([
    "klondike",
    "spider",
    "freecell",
  ] as const)("accepts the certified winning line of today's %s deal", async (variant) => {
    const h = build();
    const res = await h.call("u1", "POST", "/daily/result", {
      date: TODAY,
      variant,
      moves: dailySolution(variant, TODAY),
      timeMs: 120_000,
    });
    expect(res.status).toBe(201);
    expect(res.json.result).toMatchObject({ date: TODAY, variant, timeMs: 120_000 });
    expect(res.json.result.moves).toBeGreaterThan(10);
    expect(res.json.result.score).toBeGreaterThanOrEqual(0);
    expect(res.json.rank).toBe(1);
    expect(res.json.total).toBe(1);
    const stored = h.memory?.results.get(`u1|${TODAY}|${variant}`);
    expect(stored?.seed).toBe(dailySeed(variant, TODAY));
    expect(stored?.moveList).toBe(dailySolution(variant, TODAY));
  });

  it("derives seed, score and move count on the server and ignores client claims", async () => {
    const h = build();
    const res = await submit(h, "u1", dailySolution("klondike", TODAY), {
      seed: 12345,
      score: 999_999,
      movesCount: 1,
      uid: "someone-else",
    });
    expect(res.status).toBe(201);
    const stored = h.memory?.results.get(`u1|${TODAY}|klondike`);
    expect(stored?.uid).toBe("u1");
    expect(stored?.seed).toBe(dailySeed("klondike", TODAY));
    expect(stored?.score).not.toBe(999_999);
    expect(stored?.moves).toBe(
      decodeMoves(dailySolution("klondike", TODAY)).ok ? res.json.result.moves : -1,
    );
    expect(h.memory?.results.size).toBe(1);
  });

  it("accepts yesterday's deal (grace for a game that crossed midnight UTC)", async () => {
    const h = build();
    const res = await h.call("u1", "POST", "/daily/result", {
      date: YESTERDAY,
      variant: "klondike",
      moves: dailySolution("klondike", YESTERDAY),
      timeMs: 90_000,
    });
    expect(res.status).toBe(201);
  });

  it("answers a second result for the same day and variant with 409 and keeps the first", async () => {
    const h = build();
    const first = await submit(h, "u1", dailySolution("klondike", TODAY), { timeMs: 90_000 });
    const second = await submit(h, "u1", dailySolution("klondike", TODAY), { timeMs: 60_000 });
    expect(second.status).toBe(409);
    expect(second.json.error.code).toBe("solitaire_daily_already_submitted");
    expect(second.json.result.timeMs).toBe(90_000);
    expect(second.json.rank).toBe(first.json.rank);
    expect(h.memory?.results.size).toBe(1);
    const other = await h.call("u1", "POST", "/daily/result", {
      date: TODAY,
      variant: "freecell",
      moves: dailySolution("freecell", TODAY),
      timeMs: 90_000,
    });
    expect(other.status).toBe(201);
  });

  describe("forged and invalid results are rejected", () => {
    const line = () => dailySolution("klondike", TODAY);

    const expectRejected = async (moves: string, reason?: string) => {
      const h = build();
      const res = await submit(h, "u1", moves);
      expect(res.status).toBe(422);
      expect(res.json.error.code).toBe("solitaire_result_rejected");
      if (reason) expect(res.json.reason).toBe(reason);
      expect(h.memory?.results.size).toBe(0);
      expect(h.memory?.players.size).toBe(0);
    };

    it("rejects a prefix of the winning line (not won)", async () => {
      await expectRejected(line().slice(0, line().length - 3), "not-won");
    });

    it("rejects a move after the win", async () => {
      const decoded = decodeMoves(line());
      if (!decoded.ok) throw new Error("bad fixture");
      const extra = encodeMoves([...decoded.moves, { kind: "draw", from: 0, to: 0, count: 0 }]);
      await expectRejected(extra, "after-win");
    });

    it("rejects a line with one move changed", async () => {
      const decoded = decodeMoves(line());
      if (!decoded.ok) throw new Error("bad fixture");
      // Draw and recycle moves ignore their operands, so change a tableau move instead.
      const target = decoded.moves.findIndex((m) => m.kind === "tt" || m.kind === "wt");
      expect(target).toBeGreaterThanOrEqual(0);
      const moves = decoded.moves.map((m, i) =>
        i === target ? { ...m, to: (m.to + 3) % 7, count: m.count + 2 } : m,
      );
      const h = build();
      const res = await submit(h, "u1", encodeMoves(moves));
      expect(res.status).toBe(422);
      expect(res.json.error.code).toBe("solitaire_result_rejected");
    });

    it("rejects the winning line of another day's deal", async () => {
      await expectRejected(dailySolution("klondike", YESTERDAY));
    });

    it("rejects the winning line of another variant's deal", async () => {
      await expectRejected(dailySolution("freecell", TODAY));
    });

    it("rejects a legal but unwon opening sequence", async () => {
      const decoded = decodeMoves(line());
      if (!decoded.ok) throw new Error("bad fixture");
      await expectRejected(encodeMoves(decoded.moves.slice(0, 10)), "not-won");
    });

    it("rejects a list of illegal moves", async () => {
      await expectRejected("A".repeat(300));
    });

    it.each([
      ["a length that is not a multiple of 3", "ABCD"],
      ["characters outside the alphabet", "AB!"],
      ["an empty list", ""],
      ["too many moves", "AAA".repeat(4001)],
    ])("rejects %s with 400", async (_label, moves) => {
      const h = build();
      const res = await submit(h, "u1", moves);
      expect(res.status).toBe(400);
      expect(h.memory?.results.size).toBe(0);
    });

    it.each([
      ["a non-string move list", { moves: ["AAA"] }],
      ["an unknown variant", { variant: "patience" }],
      ["a missing variant", { variant: undefined }],
      ["a malformed date", { date: "2026-12-1" }],
      ["an impossible date", { date: "2026-02-30" }],
      ["a fractional time", { timeMs: 1.5 }],
      ["a negative time", { timeMs: -5 }],
      ["a string time", { timeMs: "9000" }],
    ])("rejects %s with 400", async (_label, patch) => {
      const h = build();
      const res = await submit(h, "u1", line(), patch);
      expect(res.status).toBe(400);
      expect(res.json.error.code).toBe("solitaire_invalid_request");
      expect(h.memory?.results.size).toBe(0);
    });

    it("rejects dates that are in the future or older than the grace window", async () => {
      const h = build();
      for (const date of ["2026-12-14", "2026-12-11", "2025-01-01", "2090-01-01"]) {
        const res = await submit(h, "u1", line(), { date });
        expect(res.status).toBe(422);
        expect(res.json.error.code).toBe("solitaire_daily_unavailable");
      }
      expect(h.memory?.results.size).toBe(0);
    });

    it("rejects implausible times", async () => {
      const h = build();
      const tooFast = await submit(h, "u1", line(), { timeMs: 500 });
      expect(tooFast.status).toBe(422);
      expect(tooFast.json.reason).toBe("time");
      const decoded = decodeMoves(line());
      const moves = decoded.ok ? decoded.moves.length : 0;
      const perMove = await submit(h, "u1", line(), { timeMs: moves * 10 });
      expect(perMove.json.reason).toBe("time");
      const tooSlow = await submit(h, "u1", line(), { timeMs: 25 * 60 * 60 * 1000 });
      expect(tooSlow.json.reason).toBe("time");
      expect(h.memory?.results.size).toBe(0);
      expect((await submit(h, "u1", line(), { timeMs: 60_000 })).status).toBe(201);
    });
  });

  it("follows the UTC day: a result for tomorrow is accepted once the clock passes midnight", async () => {
    const h = build();
    const tomorrow = "2026-12-14";
    const body = {
      date: tomorrow,
      variant: "klondike",
      moves: dailySolution("klondike", tomorrow),
      timeMs: 90_000,
    };
    expect((await h.call("u1", "POST", "/daily/result", body)).status).toBe(422);
    h.clock.now = Date.UTC(2026, 11, 14, 0, 0, 1);
    expect((await h.call("u1", "POST", "/daily/result", body)).status).toBe(201);
  });

  it("uses a deal that exists for the date", () => {
    const parsed = parseDate(TODAY);
    expect(parsed && dailyDeal("klondike", parsed)).not.toBeNull();
    expect(NOW).toBeGreaterThan(0);
  });
});

describe("GET /daily/leaderboard", () => {
  const seed = async (h: ReturnType<typeof build>) => {
    const store = h.store;
    await store.insertPlayerIfMissing({
      uid: "ann",
      displayName: "Ann",
      createdAt: new Date(NOW),
      updatedAt: new Date(NOW),
    });
    for (const [name, uid] of [
      ["Bob", "bob"],
      ["Cy", "cy"],
      ["Di", "di"],
      ["Ed", "ed"],
      ["Flo", "flo"],
    ]) {
      await store.insertPlayerIfMissing({
        uid: uid as string,
        displayName: name as string,
        createdAt: new Date(NOW),
        updatedAt: new Date(NOW),
      });
    }
    const at = (s: number) => new Date(NOW + s * 1000);
    await store.insertDailyResult(result("ann", 120, 100_000, { createdAt: at(1) }));
    await store.insertDailyResult(result("bob", 90, 300_000, { createdAt: at(2) }));
    await store.insertDailyResult(result("cy", 90, 200_000, { createdAt: at(3) }));
    await store.insertDailyResult(result("di", 90, 200_000, { createdAt: at(1) }));
    await store.insertDailyResult(result("ed", 150, 50_000, { createdAt: at(4) }));
    await store.insertDailyResult(result("flo", 90, 200_000, { createdAt: at(1) }));
    // Other boards must never leak in.
    await store.insertDailyResult(result("ann", 10, 1000, { variant: "freecell" }));
    await store.insertDailyResult(result("ann", 10, 1000, { date: YESTERDAY }));
  };

  it("orders by fewest moves, then fastest time, then earliest submission", async () => {
    const h = build();
    await seed(h);
    const res = await h.call("ann", "GET", `/daily/leaderboard?variant=klondike&date=${TODAY}`);
    expect(res.status).toBe(200);
    expect(res.json.total).toBe(6);
    expect(res.json.entries.map((e: any) => [e.rank, e.displayName])).toEqual([
      [1, "Di"],
      [2, "Flo"],
      [3, "Cy"],
      [4, "Bob"],
      [5, "Ann"],
      [6, "Ed"],
    ]);
    expect(res.json.entries.filter((e: any) => e.you).map((e: any) => e.displayName)).toEqual([
      "Ann",
    ]);
    expect(res.json.you).toMatchObject({ rank: 5, displayName: "Ann", moves: 120, you: true });
    expect(JSON.stringify(res.json)).not.toContain('"uid"');
  });

  it("returns the top N plus the caller's own rank when they are outside it", async () => {
    const h = build();
    await seed(h);
    const res = await h.call("ed", "GET", "/daily/leaderboard?variant=klondike&limit=2");
    expect(res.json.entries.map((e: any) => e.displayName)).toEqual(["Di", "Flo"]);
    expect(res.json.total).toBe(6);
    expect(res.json.you).toMatchObject({ rank: 6, displayName: "Ed", moves: 150 });
    expect(res.json.entries.some((e: any) => e.you)).toBe(false);
  });

  it("defaults to today and answers null for a caller without a result", async () => {
    const h = build();
    await seed(h);
    const res = await h.call("stranger", "GET", "/daily/leaderboard?variant=klondike");
    expect(res.json.date).toBe(TODAY);
    expect(res.json.you).toBeNull();
    const board = await h.call("stranger", "GET", "/daily/leaderboard?variant=spider");
    expect(board.json).toMatchObject({ total: 0, entries: [], you: null });
  });

  it("separates variants and dates", async () => {
    const h = build();
    await seed(h);
    const free = await h.call("ann", "GET", "/daily/leaderboard?variant=freecell");
    expect(free.json.entries).toHaveLength(1);
    const yesterday = await h.call(
      "ann",
      "GET",
      `/daily/leaderboard?variant=klondike&date=${YESTERDAY}`,
    );
    expect(yesterday.json.entries).toHaveLength(1);
    expect(yesterday.json.entries[0].moves).toBe(10);
  });

  it.each([
    ["a missing variant", "/daily/leaderboard"],
    ["an unknown variant", "/daily/leaderboard?variant=patience"],
    ["a malformed date", "/daily/leaderboard?variant=klondike&date=today"],
    ["a future date", "/daily/leaderboard?variant=klondike&date=2026-12-14"],
    ["limit 0", "/daily/leaderboard?variant=klondike&limit=0"],
    ["limit 101", "/daily/leaderboard?variant=klondike&limit=101"],
    ["a fractional limit", "/daily/leaderboard?variant=klondike&limit=2.5"],
  ])("rejects %s with 400", async (_label, path) => {
    const h = build();
    expect((await h.call("ann", "GET", path)).status).toBe(400);
  });

  it("shows a submitted result under the player's chosen name", async () => {
    const h = build();
    await h.call("u1", "PUT", "/profile", { displayName: "Quiet Fox" });
    await submit(h, "u1", dailySolution("klondike", TODAY));
    const res = await h.call("u2", "GET", "/daily/leaderboard?variant=klondike");
    expect(res.json.entries[0]).toMatchObject({ rank: 1, displayName: "Quiet Fox", you: false });
    expect(res.json.you).toBeNull();
  });
});
