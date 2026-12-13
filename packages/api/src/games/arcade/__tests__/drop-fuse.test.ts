import "./env";
import { MAX_ENCODED_LENGTH } from "@web-games/arcade-contract";
import { COLS, core as dropFuse, GAME_ID, type Move, type State } from "@web-games/drop-fuse-core";
import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { InMemoryArcadeStore } from "../memory-store";
import { defaultArcadeRegistry } from "../registry";
import { createArcadeRoutes } from "../routes";
import { T0, TODAY, tokenFor, YESTERDAY } from "./harness";

/**
 * The arcade daily flow against the REAL Drop & Fuse core through the default registry (no fake
 * core): a recorded game is accepted and stored with the score of the server's own replay, and
 * tampered move lists are refused.
 */
const G = `/${GAME_ID}`;

const app = () => {
  const store = new InMemoryArcadeStore();
  const clock = { now: T0 };
  const hono = new Hono();
  hono.route(
    "/games/arcade",
    createArcadeRoutes({
      store,
      registry: defaultArcadeRegistry,
      now: () => new Date(clock.now),
      removeIdentity: async () => {},
    }),
  );
  const call = async (uid: string, method: string, path: string, body?: unknown) => {
    const res = await hono.request(`/games/arcade${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${await tokenFor(uid)}`,
      },
      body: body === undefined || method === "GET" ? undefined : JSON.stringify(body),
    });
    return { status: res.status, json: (await res.json()) as Record<string, any> };
  };
  return { call, clock, store };
};

const heights = (state: State): number[] => state.cols.map((c) => c.length);

/**
 * A simple bot: a one-ply greedy for the first moves (most points, shortest stack), then it keeps
 * feeding the tallest column so the game is certain to end.
 */
const playDaily = (date: string, greedyMoves = 120): { moves: Move[]; score: number } => {
  let state = dropFuse.newGame(dropFuse.dailySeed(date), dropFuse.dailyOptions);
  const moves: Move[] = [];
  while (!dropFuse.isOver(state)) {
    let move = 0;
    if (moves.length < greedyMoves) {
      let bestKey = Number.NEGATIVE_INFINITY;
      for (const candidate of dropFuse.legalMoves(state)) {
        const next = dropFuse.applyMove(state, candidate).state;
        const key = next.over
          ? Number.NEGATIVE_INFINITY
          : (next.score - state.score) * 100 - Math.max(...heights(next));
        if (key > bestKey) {
          bestKey = key;
          move = candidate;
        }
      }
    } else {
      const h = heights(state);
      move = h.indexOf(Math.max(...h));
    }
    state = dropFuse.applyMove(state, move).state;
    moves.push(move);
  }
  return { moves, score: dropFuse.scoreOf(state) };
};

const submit = (
  call: ReturnType<typeof app>["call"],
  uid: string,
  date: string,
  encoded: string,
  extra: Record<string, unknown> = {},
) => call(uid, "POST", `${G}/daily`, { date, moves: encoded, ...extra });

describe("drop-fuse daily submission against the real core", () => {
  it("is registered under its own id with the real core", () => {
    expect(defaultArcadeRegistry.get(GAME_ID)?.core).toBe(dropFuse);
    expect(defaultArcadeRegistry.get(GAME_ID)?.dailyRequiresFinish).toBe(true);
  });

  it("accepts a played game and stores the score of the replay", async () => {
    const { call } = app();
    const game = playDaily(TODAY);
    expect(game.moves.length).toBeGreaterThan(20);
    const encoded = dropFuse.encodeMoves(game.moves);
    const replayed = dropFuse.replay(dropFuse.dailySeed(TODAY), game.moves);
    expect(replayed).toMatchObject({ valid: true, finished: true, score: game.score });
    expect(game.score).toBeGreaterThan(0);

    const res = await submit(call, "player-1", TODAY, encoded);
    expect(res.status).toBe(200);
    expect(res.json).toEqual({
      accepted: true,
      date: TODAY,
      score: replayed.score,
      best: replayed.best,
      movesCount: game.moves.length,
      finished: true,
      improved: false,
      rank: 1,
    });
    const board = await call("player-1", "GET", `${G}/daily/leaderboard?date=${TODAY}`);
    expect(board.json.entries).toHaveLength(1);
    expect(board.json.entries[0]).toMatchObject({ score: game.score, rank: 1, isMe: true });
  });

  it("stores the replayed score, whatever score the client claims", async () => {
    const { call } = app();
    const game = playDaily(TODAY);
    const res = await submit(call, "player-1", TODAY, dropFuse.encodeMoves(game.moves), {
      score: 9_999_999,
      best: 12,
      seed: 1,
      movesCount: 1,
    });
    expect(res.status).toBe(200);
    expect(res.json.score).toBe(game.score);
    expect(res.json.score).not.toBe(9_999_999);
  });

  it("validates each day's board with that day's seed (several days)", async () => {
    const { call, clock } = app();
    for (const [i, date] of [
      YESTERDAY,
      TODAY,
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
    ].entries()) {
      clock.now = Date.UTC(2026, 11, 12 + i, 12);
      const game = playDaily(date, 40 + i * 20);
      const res = await submit(call, "player-1", date, dropFuse.encodeMoves(game.moves));
      expect([date, res.status]).toEqual([date, 200]);
      expect(res.json.score).toBe(dropFuse.replay(dropFuse.dailySeed(date), game.moves).score);
    }
  });

  it("rejects a move appended after the game ended and keeps the honest result", async () => {
    const { call } = app();
    const game = playDaily(TODAY);
    expect((await submit(call, "p", TODAY, dropFuse.encodeMoves(game.moves))).status).toBe(200);
    const forged = dropFuse.encodeMoves([...game.moves, 0]);
    const res = await submit(call, "p", TODAY, forged);
    expect(res.status).toBe(422);
    expect(res.json.error.code).toBe("invalid_replay");
    const board = await call("p", "GET", `${G}/daily/leaderboard`);
    expect(board.json.me.score).toBe(game.score);
  });

  it("rejects a list tampered so that it breaks the rules of the board", async () => {
    const { call } = app();
    const game = playDaily(TODAY);
    const seed = dropFuse.dailySeed(TODAY);
    // Find one changed move that makes the recorded game illegal (it now ends too early, so the
    // rest of the list comes after the end).
    let tampered: Move[] | null = null;
    for (let i = 0; i < game.moves.length && !tampered; i += 1) {
      for (let column = 0; column < COLS && !tampered; column += 1) {
        if (column === game.moves[i]) continue;
        const candidate = game.moves.map((m, k) => (k === i ? column : m));
        if (!dropFuse.replay(seed, candidate).valid) tampered = candidate;
      }
    }
    expect(tampered).not.toBeNull();
    const res = await submit(call, "p", TODAY, dropFuse.encodeMoves(tampered as Move[]));
    expect(res.status).toBe(422);
    expect(res.json.error.code).toBe("invalid_replay");
    expect((await call("p", "GET", `${G}/daily/leaderboard`)).json.total).toBe(0);
  });

  it("rejects a corrupted encoding and a column that does not exist", async () => {
    const { call } = app();
    const encoded = dropFuse.encodeMoves(playDaily(TODAY).moves);
    for (const bad of [`F${encoded.slice(1)}`, `${encoded.slice(0, 5)}!${encoded.slice(6)}`, "g"]) {
      const res = await submit(call, "p", TODAY, bad);
      expect([bad.slice(0, 8), res.status]).toEqual([bad.slice(0, 8), 422]);
    }
    const oversized = await submit(call, "p", TODAY, "A".repeat(MAX_ENCODED_LENGTH + 1));
    expect(oversized.status).toBe(400);
    expect((await call("p", "GET", `${G}/daily/leaderboard`)).json.total).toBe(0);
  });

  it("rejects an unfinished game: a half-played board must not rank", async () => {
    const { call } = app();
    const game = playDaily(TODAY);
    const res = await submit(call, "p", TODAY, dropFuse.encodeMoves(game.moves.slice(0, 15)));
    expect(res.status).toBe(422);
    expect(res.json.error.code).toBe("invalid_replay");
  });

  it("ranks players by the replayed score", async () => {
    const { call } = app();
    const mine = playDaily(TODAY);
    const better = { ...mine, moves: playDaily(TODAY, 300).moves };
    await submit(call, "a", TODAY, dropFuse.encodeMoves(mine.moves));
    await submit(call, "b", TODAY, dropFuse.encodeMoves(better.moves));
    const board = await call("a", "GET", `${G}/daily/leaderboard`);
    const scores = board.json.entries.map((e: { score: number }) => e.score);
    expect(scores).toEqual([...scores].sort((x, y) => y - x));
    expect(scores).toContain(mine.score);
  });
});
