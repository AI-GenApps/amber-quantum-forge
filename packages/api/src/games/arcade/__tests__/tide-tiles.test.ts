import "./env";
import { MAX_ENCODED_LENGTH } from "@web-games/arcade-contract";
import { core, type Move, type State, type TideEvent } from "@web-games/tide-tiles-core";
import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { InMemoryArcadeStore } from "../memory-store";
import { defaultArcadeRegistry } from "../registry";
import { createArcadeRoutes } from "../routes";
import { T0, TODAY, tokenFor, YESTERDAY } from "./harness";

// The arcade API on its default registry, so the server replays the REAL Tide Tiles core.
const GAME = "tide-tiles";
const G = `/${GAME}`;

function app() {
  const store = new InMemoryArcadeStore();
  const hono = new Hono();
  hono.route(
    "/games/arcade",
    createArcadeRoutes({ store, registry: defaultArcadeRegistry, now: () => new Date(T0) }),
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
  return { call };
}

/** Open cells above the water, plus a bonus for merges: what the bot wants to keep high. */
const heuristic = (state: State, events: readonly TideEvent[]): number => {
  const open = state.board.filter((tier, i) => tier === 0 && Math.floor(i / 4) < 4 - state.tide);
  const merged = events.reduce((sum, e) => sum + (e.type === "merge" ? e.tier : 0), 0);
  return open.length * 10 + merged + (state.tide === 0 ? 5 : 0);
};

/** A simple bot: one move of lookahead on the heuristic, first in order on ties. Plays to the end. */
function playBot(date: string): { moves: Move[]; final: State } {
  let state = core.newGame(core.dailySeed(date));
  const moves: Move[] = [];
  while (!core.isOver(state)) {
    let bestMove: Move | undefined;
    let bestValue = Number.NEGATIVE_INFINITY;
    for (const move of core.legalMoves(state)) {
      const step = core.applyMove(state, move);
      let value = heuristic(step.state, step.events);
      for (const reply of core.legalMoves(step.state)) {
        const second = core.applyMove(step.state, reply);
        value = Math.max(value, heuristic(second.state, second.events));
      }
      if (value > bestValue) {
        bestValue = value;
        bestMove = move;
      }
    }
    moves.push(bestMove as Move);
    state = core.applyMove(state, bestMove as Move).state;
  }
  return { moves, final: state };
}

const submit = (
  call: ReturnType<typeof app>["call"],
  uid: string,
  date: string,
  moves: readonly Move[],
  extra: Record<string, unknown> = {},
) => call(uid, "POST", `${G}/daily`, { date, moves: core.encodeMoves(moves), ...extra });

/** Replaces the first swipe that has no legal alternative at that step by one that changes nothing. */
function tamper(date: string, moves: readonly Move[]): Move[] {
  let state = core.newGame(core.dailySeed(date));
  for (let i = 0; i < moves.length; i += 1) {
    const legal = core.legalMoves(state);
    const dead = ([0, 1, 2, 3] as Move[]).find((m) => !legal.includes(m));
    if (dead !== undefined) {
      const forged = moves.slice();
      forged[i] = dead;
      return forged;
    }
    state = core.applyMove(state, moves[i] as Move).state;
  }
  throw new Error("no step with an illegal swipe in this game");
}

describe("the registry serves the real Tide Tiles core", () => {
  it("is filed under tide-tiles and is no stub", () => {
    const entry = defaultArcadeRegistry.get(GAME);
    expect(entry?.core).toBe(core);
    expect(entry?.dailyRequiresFinish).toBe(true);
    expect(core.legalMoves(core.newGame(1)).length).toBeGreaterThan(0);
    expect(core.saveVersion).toBe(2);
  });
});

describe("POST daily with a real played game", () => {
  const honest = playBot(TODAY);

  it("plays a complete, long game to its end with the bot", () => {
    expect(core.isOver(honest.final)).toBe(true);
    expect(honest.moves.length).toBeGreaterThan(50);
    expect(honest.moves.length).toBeLessThan(MAX_ENCODED_LENGTH);
  });

  it("stores exactly the score of the replay, which equals the live score", async () => {
    const { call } = app();
    const replay = core.replay(core.dailySeed(TODAY), honest.moves);
    expect(replay).toMatchObject({ valid: true, finished: true });
    expect(replay.score).toBe(core.scoreOf(honest.final));

    const res = await submit(call, "player-1", TODAY, honest.moves);
    expect(res.status).toBe(200);
    expect(res.json).toEqual({
      accepted: true,
      date: TODAY,
      score: replay.score,
      best: replay.best,
      movesCount: honest.moves.length,
      finished: true,
      improved: false,
      rank: 1,
    });
    const board = await call("player-1", "GET", `${G}/daily/leaderboard?date=${TODAY}`);
    expect(board.json.entries[0]).toMatchObject({
      rank: 1,
      score: replay.score,
      best: core.bestOf(honest.final),
      isMe: true,
    });
    expect(board.json.total).toBe(1);
  });

  it("ignores any score or seed the client claims", async () => {
    const { call } = app();
    const res = await submit(call, "player-1", TODAY, honest.moves, {
      score: 9_999_999,
      best: 15,
      seed: 1,
      uid: "someone-else",
    });
    expect(res.status).toBe(200);
    expect(res.json.score).toBe(core.scoreOf(honest.final));
  });

  it("rejects the game with one swipe tampered, and stores nothing", async () => {
    const { call } = app();
    const forged = tamper(TODAY, honest.moves);
    expect(core.replay(core.dailySeed(TODAY), forged).valid).toBe(false);
    const res = await submit(call, "player-1", TODAY, forged);
    expect(res.status).toBe(422);
    expect(res.json.error.code).toBe("invalid_replay");
    const board = await call("player-1", "GET", `${G}/daily/leaderboard`);
    expect(board.json.total).toBe(0);
    expect(board.json.me).toBeNull();
  });

  it("keeps the honest result when a later tampered submission is refused", async () => {
    const { call } = app();
    expect((await submit(call, "player-1", TODAY, honest.moves)).status).toBe(200);
    const res = await submit(call, "player-1", TODAY, tamper(TODAY, honest.moves));
    expect(res.status).toBe(422);
    const board = await call("player-1", "GET", `${G}/daily/leaderboard`);
    expect(board.json.me.score).toBe(core.scoreOf(honest.final));
  });

  it("rejects an unfinished game, a swipe after the end and tampered encodings", async () => {
    const { call } = app();
    for (const moves of [honest.moves.slice(0, 20), [...honest.moves, 0 as Move]]) {
      const res = await submit(call, "player-1", TODAY, moves);
      expect([moves.length, res.status]).toEqual([moves.length, 422]);
    }
    for (const encoded of ["!!!", "g", "E", `${core.encodeMoves(honest.moves).slice(0, 30)}E`]) {
      const res = await call("player-1", "POST", `${G}/daily`, { date: TODAY, moves: encoded });
      expect([encoded, res.status]).toEqual([encoded, 422]);
    }
    expect((await call("player-1", "GET", `${G}/daily/leaderboard`)).json.total).toBe(0);
  });

  it("replays on the board of the submitted date: another day's game does not count", async () => {
    const { call } = app();
    const yesterdays = playBot(YESTERDAY);
    expect(core.replay(core.dailySeed(TODAY), yesterdays.moves).valid).toBe(false);
    const res = await submit(call, "player-1", TODAY, yesterdays.moves);
    expect(res.status).toBe(422);
    const own = await submit(call, "player-1", YESTERDAY, yesterdays.moves);
    expect(own.status).toBe(200);
    expect(own.json.score).toBe(core.scoreOf(yesterdays.final));
  });

  it("ranks two players by their replayed scores", async () => {
    const { call } = app();
    const worse = (() => {
      let state = core.newGame(core.dailySeed(TODAY));
      const moves: Move[] = [];
      while (!core.isOver(state)) {
        const move = core.legalMoves(state)[0] as Move;
        moves.push(move);
        state = core.applyMove(state, move).state;
      }
      return { moves, score: core.scoreOf(state) };
    })();
    expect((await submit(call, "worse", TODAY, worse.moves)).status).toBe(200);
    expect((await submit(call, "bot", TODAY, honest.moves)).status).toBe(200);
    const board = await call("worse", "GET", `${G}/daily/leaderboard`);
    const scores = (board.json.entries as { score: number }[]).map((e) => e.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect(board.json.total).toBe(2);
  });
});

describe("cloud save with the real validateSave", () => {
  it("stores a valid save, migrates a version 1 save and refuses a bad one", async () => {
    const { call } = app();
    const ok = await call("player-1", "PUT", `${G}/save`, {
      baseRevision: 0,
      version: core.saveVersion,
      payload: { ...core.emptySave(), bestScore: 321, bestTier: 6 },
    });
    expect(ok.status).toBe(200);
    expect(ok.json.save.payload).toMatchObject({ bestScore: 321, bestTier: 6 });

    const migrated = await call("player-2", "PUT", `${G}/save`, {
      baseRevision: 0,
      version: 1,
      payload: { version: 1, best: 77 },
    });
    expect(migrated.status).toBe(200);
    expect(migrated.json.save.payload).toMatchObject({ version: 2, bestScore: 77 });

    const bad = await call("player-3", "PUT", `${G}/save`, {
      baseRevision: 0,
      version: 2,
      payload: { ...core.emptySave(), bestTier: 99 },
    });
    expect(bad.status).toBe(400);
  });
});
