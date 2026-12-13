import "./env";
import {
  type ArcadeGameId,
  DAILY_SUBMIT_WINDOW_DAYS,
  MAX_ENCODED_LENGTH,
} from "@web-games/arcade-contract";
import { core as hexHive, slideBoard } from "@web-games/hex-hive-core";
import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { InMemoryArcadeStore } from "../memory-store";
import { defaultArcadeRegistry } from "../registry";
import { createArcadeRoutes } from "../routes";
import { T0, TODAY, tokenFor, YESTERDAY } from "./harness";

/**
 * The daily-submission flow against the REAL Hex Hive core, through the default registry (the
 * same one production uses): a bot plays a whole seeded game, the server replays it, and a
 * tampered move list is refused.
 */
const GAME: ArcadeGameId = "hex-hive";
const G = `/${GAME}`;

type Core = typeof hexHive;
type Move = ReturnType<Core["legalMoves"]>[number];

/** A greedy bot: the direction with the highest immediate gain (ties: lowest direction). */
const playBot = (seed: number, cap = 20_000) => {
  let state = hexHive.newGame(seed);
  const moves: Move[] = [];
  while (moves.length < cap) {
    const legal = hexHive.legalMoves(state);
    if (legal.length === 0) break;
    let pick = legal[0] as Move;
    let gain = -1;
    for (const direction of legal) {
      const g = slideBoard(state.cells, direction).gain;
      if (g > gain) {
        gain = g;
        pick = direction;
      }
    }
    state = hexHive.applyMove(state, pick).state;
    moves.push(pick);
  }
  return { moves, state };
};

const setup = () => {
  const store = new InMemoryArcadeStore();
  const clock = { now: T0 };
  const app = new Hono();
  app.route(
    "/games/arcade",
    createArcadeRoutes({
      store,
      registry: defaultArcadeRegistry,
      now: () => new Date(clock.now),
      removeIdentity: async () => {},
    }),
  );
  const call = async (uid: string, method: string, path: string, body?: unknown) => {
    const res = await app.request(`/games/arcade${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${await tokenFor(uid)}`,
      },
      body: body === undefined || method === "GET" ? undefined : JSON.stringify(body),
    });
    return { status: res.status, json: (await res.json()) as Record<string, any> };
  };
  const submit = (uid: string, date: string, encoded: string, extra: object = {}) =>
    call(uid, "POST", `${G}/daily`, { date, moves: encoded, ...extra });
  return { call, submit, clock };
};

describe("hex-hive on the arcade API", () => {
  it("is registered with the real core and requires a finished game", () => {
    const entry = defaultArcadeRegistry.get(GAME);
    expect(entry?.core).toBe(hexHive);
    expect(entry?.dailyRequiresFinish).toBe(true);
    expect(DAILY_SUBMIT_WINDOW_DAYS).toBeGreaterThan(0);
  });

  it("stores exactly the score of the server's own replay of a real finished game", async () => {
    const { submit, call } = setup();
    const seed = hexHive.dailySeed(TODAY);
    const game = playBot(seed);
    expect(hexHive.isOver(game.state)).toBe(true);
    const encoded = hexHive.encodeMoves(game.moves);
    expect(encoded.length).toBeLessThan(MAX_ENCODED_LENGTH);
    const truth = hexHive.replay(seed, game.moves);
    expect(truth).toMatchObject({
      valid: true,
      finished: true,
      score: hexHive.scoreOf(game.state),
    });

    const res = await submit("bee", TODAY, encoded);
    expect(res.status).toBe(200);
    expect(res.json).toMatchObject({
      accepted: true,
      date: TODAY,
      score: truth.score,
      best: truth.best,
      movesCount: game.moves.length,
      finished: true,
      rank: 1,
    });
    const board = await call("bee", "GET", `${G}/daily/leaderboard?date=${TODAY}`);
    expect(board.json.entries).toHaveLength(1);
    expect(board.json.entries[0]).toMatchObject({ score: truth.score, isMe: true });
  });

  it("ignores any score or board the client claims", async () => {
    const { submit } = setup();
    const game = playBot(hexHive.dailySeed(TODAY));
    const truth = hexHive.replay(hexHive.dailySeed(TODAY), game.moves);
    const res = await submit("bee", TODAY, hexHive.encodeMoves(game.moves), {
      score: 9_999_999,
      best: 14,
      seed: 1,
    });
    expect(res.status).toBe(200);
    expect(res.json.score).toBe(truth.score);
  });

  it("rejects the same game with one move tampered into a swipe that changes nothing", async () => {
    const { submit, call } = setup();
    const seed = hexHive.dailySeed(TODAY);
    const game = playBot(seed);
    // Find a step with a direction that does not apply and put it into the recorded game.
    let state = hexHive.newGame(seed);
    let at = -1;
    let illegal: Move | undefined;
    for (const [i, move] of game.moves.entries()) {
      const legal = hexHive.legalMoves(state);
      if (legal.length < 6) {
        at = i;
        illegal = ([0, 1, 2, 3, 4, 5] as Move[]).find((d) => !legal.includes(d));
        break;
      }
      state = hexHive.applyMove(state, move).state;
    }
    expect(at).toBeGreaterThanOrEqual(0);
    const forged = [...game.moves];
    forged[at] = illegal as Move;
    expect(hexHive.replay(seed, forged).valid).toBe(false);

    const res = await submit("bee", TODAY, hexHive.encodeMoves(forged));
    expect(res.status).toBe(422);
    expect(res.json.error.code).toBe("invalid_replay");
    expect((await call("bee", "GET", `${G}/daily/leaderboard`)).json.total).toBe(0);
  });

  it("rejects an extra move after the game ended, a half-played game and tampered encodings", async () => {
    const { submit, call } = setup();
    const game = playBot(hexHive.dailySeed(TODAY));
    const full = hexHive.encodeMoves(game.moves);
    const cases: [string, string][] = [
      ["a move after the end", `${full}A`],
      ["an unfinished game", hexHive.encodeMoves(game.moves.slice(0, 20))],
      ["a move that is not a direction", `${full.slice(0, 5)}G${full.slice(6)}`],
      ["a cut-off code", `${full}g`],
      ["foreign characters", "!!!"],
    ];
    for (const [name, encoded] of cases) {
      const res = await submit("bee", TODAY, encoded);
      expect([name, res.status]).toEqual([name, 422]);
      expect(res.json.error.code).toBe("invalid_replay");
    }
    expect((await call("bee", "GET", `${G}/daily/leaderboard`)).json.total).toBe(0);
  });

  it("rejects a game recorded on another day's board", async () => {
    const { submit } = setup();
    const yesterdays = playBot(hexHive.dailySeed(YESTERDAY));
    const encoded = hexHive.encodeMoves(yesterdays.moves);
    // The server derives the seed from the date: these moves are not a game on today's board.
    expect(hexHive.replay(hexHive.dailySeed(TODAY), yesterdays.moves).valid).toBe(false);
    const res = await submit("bee", TODAY, encoded);
    expect(res.status).toBe(422);
    expect(res.json.error.code).toBe("invalid_replay");
    expect((await submit("bee", YESTERDAY, encoded)).status).toBe(200);
  });

  it("keeps the better of two honest games and never lets a worse one replace it", async () => {
    const { submit, call } = setup();
    const seed = hexHive.dailySeed(TODAY);
    const strong = playBot(seed);
    // A weak but legal and finished game: always the lowest legal direction.
    let state = hexHive.newGame(seed);
    const weak: Move[] = [];
    while (!hexHive.isOver(state) && weak.length < 20_000) {
      const move = hexHive.legalMoves(state)[0] as Move;
      state = hexHive.applyMove(state, move).state;
      weak.push(move);
    }
    const strongScore = hexHive.replay(seed, strong.moves).score;
    const weakScore = hexHive.replay(seed, weak).score;
    const [low, high] = weakScore <= strongScore ? [weak, strong.moves] : [strong.moves, weak];
    const first = await submit("bee", TODAY, hexHive.encodeMoves(low));
    expect(first.status).toBe(200);
    const better = await submit("bee", TODAY, hexHive.encodeMoves(high));
    expect(better.json.score).toBe(Math.max(weakScore, strongScore));
    const worse = await submit("bee", TODAY, hexHive.encodeMoves(low));
    expect(worse.json).toMatchObject({ accepted: false, score: Math.max(weakScore, strongScore) });
    const board = await call("bee", "GET", `${G}/daily/leaderboard`);
    expect(board.json.me.score).toBe(Math.max(weakScore, strongScore));
  });
});
