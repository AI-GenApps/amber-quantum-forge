import "./env";
import { core as mergeTrails } from "@web-games/merge-trails-core";
import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { InMemoryArcadeStore } from "../memory-store";
import { defaultArcadeRegistry } from "../registry";
import { createArcadeRoutes } from "../routes";
import { T0, TODAY, tokenFor, YESTERDAY } from "./harness";

/**
 * The daily flow of Merge Trails against the REAL core: a bot plays the seeded daily board, the
 * client submits the encoded moves, and the server must store exactly the score its own replay
 * gives, and refuse a game that was tampered with.
 */
const GAME = "/merge-trails";
const seedOf = (date: string) => mergeTrails.dailySeed(date);

const app = () => {
  const root = new Hono();
  root.route(
    "/games/arcade",
    createArcadeRoutes({
      store: new InMemoryArcadeStore(),
      registry: defaultArcadeRegistry,
      now: () => new Date(T0),
      removeIdentity: async () => {},
    }),
  );
  return async (uid: string, method: string, path: string, body?: unknown) => {
    const res = await root.request(`/games/arcade${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${await tokenFor(uid)}`,
      },
      body: body === undefined || method === "GET" ? undefined : JSON.stringify(body),
    });
    return { status: res.status, json: (await res.json()) as Record<string, any> };
  };
};

type Policy = (legal: readonly number[], gains: readonly number[], turn: number) => number;

/** Plays the daily board of `date` to the end with a simple policy and returns the moves. */
const play = (date: string, policy: Policy): { moves: number[]; score: number } => {
  let state = mergeTrails.newGame(seedOf(date), mergeTrails.dailyOptions);
  const moves: number[] = [];
  while (!mergeTrails.isOver(state)) {
    const legal = mergeTrails.legalMoves(state);
    const gains = legal.map((m) => mergeTrails.applyMove(state, m).state.score - state.score);
    const move = policy(legal, gains, moves.length);
    state = mergeTrails.applyMove(state, move).state;
    moves.push(move);
  }
  return { moves, score: mergeTrails.scoreOf(state) };
};

/** Greedy: the legal swipe that pays the most points now, preferring left, down, right, up. */
const greedy: Policy = (legal, gains) => {
  const order = [3, 2, 1, 0];
  let pick = legal[0] as number;
  let top = -1;
  for (const move of order) {
    const gain = gains[legal.indexOf(move)] ?? -1;
    if (legal.includes(move) && gain > top) {
      top = gain;
      pick = move;
    }
  }
  return pick;
};

/** Naive: always the first legal swipe of a rotating preference; ends early with a low score. */
const naive: Policy = (legal, _gains, turn) => {
  const rotated = [0, 1, 2, 3].map((i) => (i + turn) % 4);
  return rotated.find((m) => legal.includes(m)) as number;
};

const send = (call: ReturnType<typeof app>, uid: string, date: string, moves: readonly number[]) =>
  call(uid, "POST", `${GAME}/daily`, { date, moves: mergeTrails.encodeMoves(moves) });

describe("Merge Trails daily submission against the real core", () => {
  it("the real core is the one registered for merge-trails", () => {
    expect(defaultArcadeRegistry.get("merge-trails")?.core).toBe(mergeTrails);
    expect(mergeTrails.dailyOptions).toEqual({ mode: "daily" });
  });

  it("stores exactly the score of the server's own replay of a bot's finished game", async () => {
    const call = app();
    const game = play(TODAY, greedy);
    const replay = mergeTrails.replay(seedOf(TODAY), game.moves, mergeTrails.dailyOptions);
    expect(replay).toMatchObject({ valid: true, finished: true, score: game.score });
    expect(game.moves.length).toBeGreaterThan(20);

    const res = await send(call, "player", TODAY, game.moves);
    expect(res.status).toBe(200);
    expect(res.json).toMatchObject({
      accepted: true,
      date: TODAY,
      score: replay.score,
      best: replay.best,
      movesCount: game.moves.length,
      finished: true,
      improved: false,
      rank: 1,
    });
    const board = await call("player", "GET", `${GAME}/daily/leaderboard?date=${TODAY}`);
    expect(board.json.entries[0]).toMatchObject({ score: replay.score, isMe: true });
  });

  it("ignores a score claimed by the client", async () => {
    const call = app();
    const game = play(TODAY, naive);
    const res = await call("player", "POST", `${GAME}/daily`, {
      date: TODAY,
      moves: mergeTrails.encodeMoves(game.moves),
      score: 99_999_999,
      best: 12,
    });
    expect(res.status).toBe(200);
    expect(res.json.score).toBe(game.score);
  });

  it("rejects a game with one tampered move and keeps the honest result", async () => {
    const call = app();
    const honest = play(TODAY, naive);
    expect((await send(call, "player", TODAY, honest.moves)).status).toBe(200);

    const game = play(TODAY, greedy);
    // Replace a move by a swipe that changes nothing on that position: the server must refuse it.
    let state = mergeTrails.newGame(seedOf(TODAY), mergeTrails.dailyOptions);
    let at = -1;
    let illegal: number | undefined;
    for (let i = 0; i < game.moves.length && illegal === undefined; i += 1) {
      illegal = [0, 1, 2, 3].find((m) => !mergeTrails.legalMoves(state).includes(m));
      if (illegal === undefined)
        state = mergeTrails.applyMove(state, game.moves[i] as number).state;
      else at = i;
    }
    expect(illegal).toBeDefined();
    const tampered = [...game.moves];
    tampered[at] = illegal as number;
    expect(mergeTrails.replay(seedOf(TODAY), tampered, mergeTrails.dailyOptions).valid).toBe(false);

    const res = await send(call, "player", TODAY, tampered);
    expect(res.status).toBe(422);
    expect(res.json.error.code).toBe("invalid_replay");
    const board = await call("player", "GET", `${GAME}/daily/leaderboard?date=${TODAY}`);
    expect(board.json.me.score).toBe(honest.score);
    expect(board.json.total).toBe(1);
  });

  it("rejects a move after the end, an unfinished game and tampered encodings", async () => {
    const call = app();
    const game = play(TODAY, greedy);
    const cases: [string, readonly number[]][] = [
      ["a move after the end", [...game.moves, 3]],
      ["an unfinished game", game.moves.slice(0, 5)],
    ];
    for (const [name, moves] of cases) {
      const res = await send(call, "p", TODAY, moves);
      expect([name, res.status]).toEqual([name, 422]);
      expect(res.json.error.code).toBe("invalid_replay");
    }
    for (const encoded of [`${mergeTrails.encodeMoves(game.moves)}E`, "E", "g", "!!!"]) {
      const res = await call("p", "POST", `${GAME}/daily`, { date: TODAY, moves: encoded });
      expect([encoded.slice(-3), res.status]).toEqual([encoded.slice(-3), 422]);
    }
    expect((await call("p", "GET", `${GAME}/daily/leaderboard?date=${TODAY}`)).json.total).toBe(0);
  });

  it("derives the board from the date itself: another day's game is judged on today's board", async () => {
    const call = app();
    const yesterdays = play(YESTERDAY, greedy);
    const onToday = mergeTrails.replay(seedOf(TODAY), yesterdays.moves, mergeTrails.dailyOptions);
    const res = await send(call, "p", TODAY, yesterdays.moves);
    if (onToday.valid && onToday.finished) expect(res.json.score).toBe(onToday.score);
    else expect(res.status).toBe(422);
    // The same moves are accepted for yesterday's own board, with yesterday's score.
    const own = await send(call, "p", YESTERDAY, yesterdays.moves);
    expect(own.status).toBe(200);
    expect(own.json.score).toBe(yesterdays.score);
  });

  it("only plays the daily options: a game recorded on the endless board is not trusted", async () => {
    const call = app();
    let state = mergeTrails.newGame(seedOf(TODAY), { mode: "endless", size: 4 });
    const moves: number[] = [];
    while (!mergeTrails.isOver(state)) {
      const move = mergeTrails.legalMoves(state)[0] as number;
      state = mergeTrails.applyMove(state, move).state;
      moves.push(move);
    }
    const onDaily = mergeTrails.replay(seedOf(TODAY), moves, mergeTrails.dailyOptions);
    const res = await send(call, "p", TODAY, moves);
    if (onDaily.valid && onDaily.finished) expect(res.json.score).toBe(onDaily.score);
    else expect(res.status).toBe(422);
  });

  it("keeps the better of two honest games and ranks players by replayed score", async () => {
    const call = app();
    const low = play(TODAY, naive);
    const high = play(TODAY, greedy);
    expect(high.score).not.toBe(low.score);
    const [loser, winner] = high.score > low.score ? [low, high] : [high, low];
    expect((await send(call, "a", TODAY, loser.moves)).json).toMatchObject({
      accepted: true,
      rank: 1,
    });
    expect((await send(call, "b", TODAY, winner.moves)).json).toMatchObject({
      accepted: true,
      rank: 1,
    });
    const board = await call("a", "GET", `${GAME}/daily/leaderboard?date=${TODAY}`);
    expect(board.json.entries.map((e: { score: number }) => e.score)).toEqual([
      winner.score,
      loser.score,
    ]);
    const better = await send(call, "a", TODAY, winner.moves);
    expect(better.json).toMatchObject({ accepted: true, improved: true, score: winner.score });
    const worse = await send(call, "a", TODAY, loser.moves);
    expect(worse.json).toMatchObject({ accepted: false, score: winner.score });
  });
});
