import { core as elementForge } from "@web-games/element-forge-core";
import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import "./env";
import { InMemoryArcadeStore } from "../memory-store";
import { defaultArcadeRegistry } from "../registry";
import { createArcadeRoutes } from "../routes";
import { T0, TODAY, tokenFor, YESTERDAY } from "./harness";

/**
 * The arcade daily flow against the REAL Element Forge core (no fake core): the server derives the
 * seed from the date, replays the player's moves with `@web-games/element-forge-core` and stores the
 * score of that replay. Set up like `daily.test.ts`, but on `defaultArcadeRegistry`.
 */
const GAME = "element-forge";
const G = `/${GAME}`;

const app = () => {
  const store = new InMemoryArcadeStore();
  const routes = new Hono();
  routes.route(
    "/games/arcade",
    createArcadeRoutes({
      store,
      registry: defaultArcadeRegistry,
      removeIdentity: async () => {},
      now: () => new Date(T0),
    }),
  );
  const call = async (uid: string, method: string, path: string, body?: unknown) => {
    const res = await routes.request(`/games/arcade${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${await tokenFor(uid)}`,
      },
      body: body === undefined || method === "GET" ? undefined : JSON.stringify(body),
    });
    return { status: res.status, json: (await res.json()) as Record<string, any> };
  };
  return { call };
};

const submit = (
  call: ReturnType<typeof app>["call"],
  uid: string,
  date: string,
  moves: readonly number[],
) => call(uid, "POST", `${G}/daily`, { date, moves: elementForge.encodeMoves(moves) });

/** A simple bot: prefers down, left, right, up, which keeps a game going for a few hundred swipes. */
const playBot = (date: string, preference = [2, 3, 1, 0]) => {
  const seed = elementForge.dailySeed(date);
  let state = elementForge.newGame(seed);
  const moves: number[] = [];
  while (!elementForge.isOver(state)) {
    const legal = elementForge.legalMoves(state);
    const move = preference.find((m) => legal.includes(m)) as number;
    state = elementForge.applyMove(state, move).state;
    moves.push(move);
  }
  return { seed, moves, score: elementForge.scoreOf(state), best: elementForge.bestOf(state) };
};

/** The first index where a swipe slides nothing, and that swipe. */
const illegalAt = (date: string, moves: readonly number[]) => {
  let state = elementForge.newGame(elementForge.dailySeed(date));
  for (let index = 0; index < moves.length; index += 1) {
    const legal = elementForge.legalMoves(state);
    const illegal = [0, 1, 2, 3].find((m) => !legal.includes(m));
    if (illegal !== undefined) return { index, illegal };
    state = elementForge.applyMove(state, moves[index] as number).state;
  }
  throw new Error("the game never had an illegal swipe");
};

describe("element-forge daily flow on the real core", () => {
  it("is registered with its real core and requires a finished game", () => {
    const entry = defaultArcadeRegistry.get(GAME);
    expect(entry?.core).toBe(elementForge);
    expect(entry?.dailyRequiresFinish).toBe(true);
  });

  it("accepts a finished bot game and stores exactly the score of the replay", async () => {
    const { call } = app();
    const game = playBot(TODAY);
    expect(game.moves.length).toBeGreaterThan(30);
    const replayed = elementForge.replay(game.seed, game.moves);
    expect(replayed).toMatchObject({ valid: true, finished: true, score: game.score });

    const res = await submit(call, "player-1", TODAY, game.moves);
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
    expect(board.json.entries[0]).toMatchObject({ score: replayed.score, isMe: true });
  });

  it("ignores any score the client claims", async () => {
    const { call } = app();
    const game = playBot(TODAY);
    const res = await call("player-1", "POST", `${G}/daily`, {
      date: TODAY,
      moves: elementForge.encodeMoves(game.moves),
      score: 99_999_999,
      best: 11,
    });
    expect(res.status).toBe(200);
    expect(res.json.score).toBe(game.score);
    expect(res.json.best).toBe(game.best);
  });

  it("rejects a tampered game (one swipe replaced by one that slides nothing)", async () => {
    const { call } = app();
    const game = playBot(TODAY);
    const { index, illegal } = illegalAt(TODAY, game.moves);
    const forged = [...game.moves];
    forged[index] = illegal;
    expect(elementForge.replay(game.seed, forged)).toMatchObject({ valid: false });

    const res = await submit(call, "player-1", TODAY, forged);
    expect(res.status).toBe(422);
    expect(res.json.error.code).toBe("invalid_replay");
    const board = await call("player-1", "GET", `${G}/daily/leaderboard?date=${TODAY}`);
    expect(board.json.total).toBe(0);
  });

  it("rejects a tampered encoding, a trailing move, an unfinished game and a foreign board", async () => {
    const { call } = app();
    const game = playBot(TODAY);
    const encoded = elementForge.encodeMoves(game.moves);
    const post = (moves: string, date = TODAY) =>
      call("player-1", "POST", `${G}/daily`, { date, moves });

    expect((await post(`${encoded}E`)).status).toBe(422); // not a direction code
    expect((await post(`${encoded.slice(0, 10)}!${encoded.slice(11)}`)).status).toBe(422);
    expect((await post(`${encoded}A`)).status).toBe(422); // a swipe after the game ended
    expect((await post(encoded.slice(0, 20))).status).toBe(422); // unfinished
    // Yesterday's recorded game is almost surely not a legal, finished game on today's board.
    const other = playBot(YESTERDAY);
    expect(elementForge.replay(elementForge.dailySeed(TODAY), other.moves).finished).toBe(false);
    expect((await post(elementForge.encodeMoves(other.moves))).status).toBe(422);
    expect((await call("player-1", "GET", `${G}/daily/leaderboard`)).json.total).toBe(0);
  });

  it("keeps the best result per player and day", async () => {
    const { call } = app();
    const low = playBot(TODAY, [0, 1, 3, 2]);
    const high = playBot(TODAY);
    const [worse, better] = low.score <= high.score ? [low, high] : [high, low];
    expect(better.score).toBeGreaterThan(worse.score);
    expect((await submit(call, "player-1", TODAY, worse.moves)).json.accepted).toBe(true);
    const improved = await submit(call, "player-1", TODAY, better.moves);
    expect(improved.json).toMatchObject({ accepted: true, improved: true, score: better.score });
    const again = await submit(call, "player-1", TODAY, worse.moves);
    expect(again.json).toMatchObject({ accepted: false, score: better.score });
  });

  it("ranks two players by the score the server computed", async () => {
    const { call } = app();
    const strong = playBot(TODAY);
    const weak = playBot(TODAY, [0, 1, 3, 2]);
    expect(strong.score).not.toBe(weak.score);
    await submit(call, "player-a", TODAY, strong.moves);
    await submit(call, "player-b", TODAY, weak.moves);
    const board = await call("player-a", "GET", `${G}/daily/leaderboard?date=${TODAY}`);
    expect(board.json.total).toBe(2);
    expect(board.json.entries.map((e: { score: number }) => e.score)).toEqual(
      [strong.score, weak.score].sort((a, b) => b - a),
    );
  });
});
