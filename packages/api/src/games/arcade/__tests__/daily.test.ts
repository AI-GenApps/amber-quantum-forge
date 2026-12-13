import { LEADERBOARD_PAGE_SIZE, MAX_ENCODED_LENGTH } from "@web-games/arcade-contract";
import { describe, expect, it } from "vitest";
import { FAKE_GAME_ID, FAKE_TURNS, fakeCore, playGame } from "./fake-core";
import { harness, T0, TODAY, YESTERDAY } from "./harness";

const G = `/${FAKE_GAME_ID}`;
const seedOf = (date: string) => fakeCore.dailySeed(date);
const submit = (
  call: ReturnType<typeof harness>["call"],
  uid: string,
  date: string,
  moves: readonly number[],
  extra: Record<string, unknown> = {},
  game = G,
) => call(uid, "POST", `${game}/daily`, { date, moves: fakeCore.encodeMoves(moves), ...extra });

const best = (date: string) => playGame(seedOf(date));
const worst = (date: string) => playGame(seedOf(date), (legal) => Math.min(...legal));

describe("POST daily: the server replays the moves", () => {
  it("accepts a legal finished game and stores the score of the replay", async () => {
    const { call } = harness();
    const game = best(TODAY);
    const res = await submit(call, "u1", TODAY, game.moves);
    expect(res.status).toBe(200);
    expect(res.json).toEqual({
      accepted: true,
      date: TODAY,
      score: game.score,
      best: fakeCore.replay(seedOf(TODAY), game.moves).best,
      movesCount: FAKE_TURNS,
      finished: true,
      improved: false,
      rank: 1,
    });
  });

  it("ignores any score the client claims", async () => {
    const { call } = harness();
    const game = worst(TODAY);
    const res = await submit(call, "u1", TODAY, game.moves, {
      score: 999_999,
      best: 999,
      seed: 1,
      movesCount: 1,
      uid: "someone-else",
    });
    expect(res.status).toBe(200);
    expect(res.json.score).toBe(game.score);
    expect(res.json.score).not.toBe(999_999);
    const board = await call("u1", "GET", `${G}/daily/leaderboard?date=${TODAY}`);
    expect(board.json.entries).toHaveLength(1);
    expect(board.json.entries[0]).toMatchObject({ score: game.score, isMe: true });
    expect((await call("someone-else", "GET", `${G}/daily/leaderboard`)).json.total).toBe(1);
  });

  it("derives the seed itself: a game recorded on another day's board is rejected", async () => {
    const { call } = harness();
    const yesterdays = best(YESTERDAY);
    // Legal on yesterday's board, but the replay on today's board disagrees (a forbidden move).
    expect(fakeCore.replay(seedOf(TODAY), yesterdays.moves).valid).toBe(false);
    const res = await submit(call, "u1", TODAY, yesterdays.moves);
    expect(res.status).toBe(422);
    expect(res.json.error.code).toBe("invalid_replay");
    expect((await call("u1", "GET", `${G}/daily/leaderboard`)).json.total).toBe(0);
  });

  it("rejects a tampered move list and keeps the earlier honest result", async () => {
    const { call } = harness();
    const honest = worst(TODAY);
    expect((await submit(call, "u1", TODAY, honest.moves)).status).toBe(200);
    const forged = [...best(TODAY).moves];
    // Swap the first move for the one move the board forbids there.
    const legal = fakeCore.legalMoves(fakeCore.newGame(seedOf(TODAY)));
    forged[0] = [0, 1, 2, 3].find((move) => !legal.includes(move)) as number;
    const res = await submit(call, "u1", TODAY, forged);
    expect(res.status).toBe(422);
    expect(res.json.error.code).toBe("invalid_replay");
    const board = await call("u1", "GET", `${G}/daily/leaderboard`);
    expect(board.json.me.score).toBe(honest.score);
  });

  it("rejects moves after the game is over, unfinished games and empty or garbage lists", async () => {
    const { call } = harness();
    const game = best(TODAY);
    for (const moves of [
      [...game.moves, 0], // a move after the end
      game.moves.slice(0, 3), // unfinished while finishing is required
      [99], // out of range
    ]) {
      const res = await submit(call, "u1", TODAY, moves);
      expect([moves.length, res.status]).toEqual([moves.length, 422]);
      expect(res.json.error.code).toBe("invalid_replay");
    }
    for (const moves of ["", "A".repeat(MAX_ENCODED_LENGTH + 1)]) {
      const res = await call("u1", "POST", `${G}/daily`, { date: TODAY, moves });
      expect([moves.length, res.status]).toEqual([moves.length, 400]);
    }
    expect((await call("u1", "POST", `${G}/daily`, { date: TODAY, moves: "!!!" })).status).toBe(
      422,
    );
    // Truncated variable-length code: 'g' has the continuation bit set and nothing follows.
    expect((await call("u1", "POST", `${G}/daily`, { date: TODAY, moves: "g" })).status).toBe(422);
    expect((await call("u1", "GET", `${G}/daily/leaderboard`)).json.total).toBe(0);
  });

  it("accepts an unfinished game only where the entry does not require finishing", async () => {
    const { call } = harness();
    const partial = best(TODAY).moves.slice(0, 3);
    const res = await submit(call, "u1", TODAY, partial, {}, "/fake-open");
    expect(res.status).toBe(200);
    expect(res.json).toMatchObject({ accepted: true, finished: false, movesCount: 3 });
  });

  it("rejects absurd move counts", async () => {
    const { call } = harness();
    const res = await call("u1", "POST", `${G}/daily`, {
      date: TODAY,
      moves: "A".repeat(MAX_ENCODED_LENGTH),
    });
    expect(res.status).toBe(422);
    expect(res.json.error.code).toBe("invalid_replay");
  });

  it("validates the request body", async () => {
    const { call } = harness();
    for (const body of [
      {},
      { date: "2026-02-30", moves: "A" },
      { date: "yesterday", moves: "A" },
      { date: TODAY },
      { date: TODAY, moves: 5 },
      [],
    ]) {
      const res = await call("u1", "POST", `${G}/daily`, body);
      expect([JSON.stringify(body), res.status]).toEqual([JSON.stringify(body), 400]);
    }
  });
});

describe("POST daily: dates and duplicates", () => {
  it("accepts today and yesterday (UTC) and nothing else", async () => {
    const { call, clock } = harness();
    expect((await submit(call, "u1", YESTERDAY, best(YESTERDAY).moves)).status).toBe(200);
    expect((await submit(call, "u1", TODAY, best(TODAY).moves)).status).toBe(200);
    for (const date of ["2026-12-11", "2026-12-14", "2027-01-01", "2020-01-01"]) {
      const res = await submit(call, "u1", date, best(date).moves);
      expect([date, res.status]).toEqual([date, 422]);
      expect(res.json.error.code).toBe("date_out_of_window");
    }
    clock.now = T0 + 86_400_000; // the next UTC day: yesterday's board has closed
    expect((await submit(call, "u1", YESTERDAY, best(YESTERDAY).moves)).json.error.code).toBe(
      "date_out_of_window",
    );
    expect((await submit(call, "u1", "2026-12-14", best("2026-12-14").moves)).status).toBe(200);
  });

  it("uses the UTC date, not the caller's", async () => {
    const { call, clock } = harness();
    clock.now = Date.UTC(2026, 11, 13, 0, 0, 1);
    expect((await submit(call, "u1", YESTERDAY, best(YESTERDAY).moves)).status).toBe(200);
    clock.now = Date.UTC(2026, 11, 12, 23, 59, 59);
    expect((await submit(call, "u1", TODAY, best(TODAY).moves)).json.error.code).toBe(
      "date_out_of_window",
    );
  });

  it("does not store a duplicate or lower result, but lets a better one replace it", async () => {
    const { call } = harness();
    const low = worst(TODAY);
    const high = best(TODAY);
    expect(high.score).toBeGreaterThan(low.score);
    const first = await submit(call, "u1", TODAY, low.moves);
    expect(first.json).toMatchObject({ accepted: true, improved: false, score: low.score });
    const again = await submit(call, "u1", TODAY, low.moves);
    expect(again.status).toBe(200);
    expect(again.json).toMatchObject({
      accepted: false,
      improved: false,
      score: low.score,
      rank: 1,
    });
    const better = await submit(call, "u1", TODAY, high.moves);
    expect(better.json).toMatchObject({ accepted: true, improved: true, score: high.score });
    const worse = await submit(call, "u1", TODAY, low.moves);
    expect(worse.json).toMatchObject({ accepted: false, score: high.score });
    expect((await call("u1", "GET", `${G}/daily/leaderboard`)).json).toMatchObject({
      total: 1,
      me: { score: high.score },
    });
  });

  it("rate limits submissions per player", async () => {
    const { call } = harness({ dailySubmitsPerMinute: 3 });
    const game = best(TODAY);
    for (let i = 0; i < 3; i += 1)
      expect((await submit(call, "u1", TODAY, game.moves)).status).toBe(200);
    const limited = await submit(call, "u1", TODAY, game.moves);
    expect(limited.status).toBe(429);
    expect(limited.json.error.code).toBe("rate_limited");
    expect((await submit(call, "u2", TODAY, game.moves)).status).toBe(200);
  });
});

describe("GET daily leaderboard", () => {
  const playersWith = async (h: ReturnType<typeof harness>) => {
    const strong = best(TODAY);
    const weak = worst(TODAY);
    // The same moves rank by who submitted first; fewer moves would rank first but the fake always plays 6.
    await submit(h.call, "weak", TODAY, weak.moves);
    h.clock.now += 1000;
    await submit(h.call, "early", TODAY, strong.moves);
    h.clock.now += 1000;
    await submit(h.call, "late", TODAY, strong.moves);
    return { strong, weak };
  };

  it("orders by score, then earlier submission, and names players", async () => {
    const h = harness();
    const { strong, weak } = await playersWith(h);
    await h.call("early", "PUT", `${G}/profile`, { displayName: "Early Bird" });
    const res = await h.call("weak", "GET", `${G}/daily/leaderboard?date=${TODAY}`);
    expect(res.status).toBe(200);
    expect(res.json.gameId).toBe(FAKE_GAME_ID);
    expect(res.json.date).toBe(TODAY);
    expect(res.json.total).toBe(3);
    expect(res.json.entries.map((e: any) => [e.rank, e.score, e.isMe])).toEqual([
      [1, strong.score, false],
      [2, strong.score, false],
      [3, weak.score, true],
    ]);
    expect(res.json.entries[0].displayName).toBe("Early Bird");
    expect(res.json.entries[1].displayName).toMatch(/^Player \d{4}$/);
    expect(res.json.entries[1].displayName).not.toContain("late");
    expect(res.json.me).toMatchObject({ rank: 3, score: weak.score, isMe: true });
    expect(JSON.stringify(res.json)).not.toContain('early"');
  });

  it("defaults to today, and is empty for other days and other games", async () => {
    const h = harness();
    await playersWith(h);
    expect((await h.call("weak", "GET", `${G}/daily/leaderboard`)).json.total).toBe(3);
    const other = await h.call("weak", "GET", `${G}/daily/leaderboard?date=${YESTERDAY}`);
    expect(other.json).toMatchObject({ total: 0, entries: [], me: null });
    expect((await h.call("weak", "GET", "/fake-open/daily/leaderboard")).json.total).toBe(0);
    expect((await h.call("weak", "GET", `${G}/daily/leaderboard?date=garbage`)).status).toBe(400);
  });

  it("returns the top page and the caller's rank when the caller is below it", async () => {
    const h = harness();
    const strong = best(TODAY);
    const weak = worst(TODAY);
    // The weak caller is first by time, then more players with a better score arrive.
    await submit(h.call, "caller", TODAY, weak.moves);
    for (let i = 0; i < LEADERBOARD_PAGE_SIZE + 5; i += 1) {
      h.clock.now += 1000;
      await submit(h.call, `p${String(i).padStart(3, "0")}`, TODAY, strong.moves);
    }
    const res = await h.call("caller", "GET", `${G}/daily/leaderboard`);
    expect(res.json.entries).toHaveLength(LEADERBOARD_PAGE_SIZE);
    expect(res.json.entries.every((e: any) => !e.isMe)).toBe(true);
    expect(res.json.total).toBe(LEADERBOARD_PAGE_SIZE + 6);
    expect(res.json.me).toMatchObject({
      rank: LEADERBOARD_PAGE_SIZE + 6,
      score: weak.score,
      isMe: true,
    });
    const outsider = await h.call("nobody", "GET", `${G}/daily/leaderboard`);
    expect(outsider.json.me).toBeNull();
    expect(outsider.json.entries[0].rank).toBe(1);
  });
});
