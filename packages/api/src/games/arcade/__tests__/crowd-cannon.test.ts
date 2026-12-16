import "./env";
import { encodeInts, MAX_ENCODED_LENGTH } from "@web-games/arcade-contract";
import {
  type Battle,
  core,
  createBattle,
  createBot,
  DAILY_OPTIONS,
  dailyLoadout,
  generateLevel,
  MAX_MOVES,
  MAX_RUN_TICKS,
  type Move,
  PLAYING,
  recordMoves,
  step,
} from "@web-games/crowd-cannon-core";
import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { InMemoryArcadeStore } from "../memory-store";
import { defaultArcadeRegistry } from "../registry";
import { createArcadeRoutes } from "../routes";
import { T0, TODAY, tokenFor, YESTERDAY } from "./harness";

/**
 * The arcade backend against the REAL Crowd Cannon core: the client uploads the encoded per-tick
 * input log of a daily battle, the server replays it on the board derived from the date and stores
 * exactly the score of its own replay.
 */
const GAME = "crowd-cannon";
const G = `/${GAME}`;
// A generous wall-clock ceiling: a replay takes 25-130 ms on a laptop but 270-370 ms on a loaded
// shared CI runner (the PR run of 2026-12-15 failed a 250 ms limit three times). It still catches an
// order-of-magnitude regression, which is what this guard is for.
const REPLAY_BUDGET_MS = 1000;

const app = () => {
  const store = new InMemoryArcadeStore();
  const removed: string[] = [];
  const hono = new Hono();
  hono.route(
    "/games/arcade",
    createArcadeRoutes({
      store,
      registry: defaultArcadeRegistry,
      now: () => new Date(T0),
      removeIdentity: async (uid) => {
        removed.push(uid);
      },
      dailySubmitsPerMinute: 1000,
    }),
  );
  const call = async (uid: string, method: string, path: string, body?: unknown) => {
    const res = await hono.request(`/games/arcade${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${await tokenFor(uid)}`,
      },
      body:
        body === undefined || method === "GET" || method === "DELETE"
          ? undefined
          : JSON.stringify(body),
    });
    return { status: res.status, json: (await res.json()) as Record<string, any> };
  };
  return { call, store, removed };
};

type Call = ReturnType<typeof app>["call"];

/** A scripted player on the daily board of `date`: the recorded input log and the battle it made. */
const play = (
  date: string,
  kind: "sweep" | "idle",
  seedOf = core.dailySeed,
): { moves: Move[]; battle: Battle } => {
  const seed = seedOf(date);
  const battle = core.newGame(seed, DAILY_OPTIONS);
  const bot = createBot(kind);
  const inputs = [];
  while (battle.status === PLAYING) {
    const input = bot(battle);
    inputs.push(input);
    step(battle, input);
  }
  return { moves: recordMoves(inputs), battle };
};

const submit = (call: Call, uid: string, date: string, moves: readonly Move[]) =>
  call(uid, "POST", `${G}/daily`, { date, moves: core.encodeMoves(moves) });

const replayOf = (date: string, moves: readonly Move[]) =>
  core.replay(core.dailySeed(date), moves, DAILY_OPTIONS);

/** A honest, different-scoring log: the sweep bot, with the champion call and swaps left out. */
const lazy = (date: string): Move[] => {
  const seed = core.dailySeed(date);
  const battle = core.newGame(seed, DAILY_OPTIONS);
  const bot = createBot("sweep");
  const inputs = [];
  while (battle.status === PLAYING) {
    const input = { ...bot(battle), fireChampion: false };
    inputs.push(input);
    step(battle, input);
  }
  return recordMoves(inputs);
};

describe("Crowd Cannon in the arcade registry", () => {
  it("is registered with the real core, requires a finished and won run", () => {
    const entry = defaultArcadeRegistry.get(GAME);
    expect(entry?.core).toBe(core);
    expect(entry?.gameId).toBe(GAME);
    expect(entry?.dailyRequiresFinish).toBe(true);
    expect(entry?.dailyMinScore).toBe(1);
    expect(core.dailyOptions).toEqual({ mode: "daily" });
  });

  it("stays within the wire limits: the longest move list encodes below MAX_ENCODED_LENGTH", () => {
    const widest: Move = { ticks: 31, aimX: 1023, swap: true, fireChampion: true };
    expect(core.encodeMoves(Array.from({ length: MAX_MOVES }, () => widest)).length).toBeLessThan(
      MAX_ENCODED_LENGTH,
    );
  });
});

describe("Crowd Cannon daily submission", () => {
  it("stores exactly the score of the server's own replay of a genuine input log, and ranks it", async () => {
    const { call } = app();
    const game = play(TODAY, "sweep");
    const replay = replayOf(TODAY, game.moves);
    expect(replay).toMatchObject({ valid: true, finished: true });
    expect(replay.score).toBeGreaterThan(0);
    expect(replay.score).toBe(core.scoreOf(game.battle));

    const res = await submit(call, "player", TODAY, game.moves);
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
    const board = await call("player", "GET", `${G}/daily/leaderboard?date=${TODAY}`);
    expect(board.json.entries[0]).toMatchObject({
      score: replay.score,
      best: replay.best,
      isMe: true,
    });
  });

  it("ignores a score claimed by the client (forged score)", async () => {
    const { call } = app();
    const game = play(TODAY, "sweep");
    const res = await call("cheat", "POST", `${G}/daily`, {
      date: TODAY,
      moves: core.encodeMoves(game.moves),
      score: 99_999_999,
      best: 1,
    });
    expect(res.status).toBe(200);
    expect(res.json.score).toBe(core.scoreOf(game.battle));
    expect(res.json.best).toBe(game.battle.endTick);
    const board = await call("cheat", "GET", `${G}/daily/leaderboard?date=${TODAY}`);
    expect(board.json.entries[0].score).toBe(core.scoreOf(game.battle));
  });

  it("ranks a tampered input log by what it really replays to, never by the original score", async () => {
    const { call } = app();
    const game = play(TODAY, "sweep");
    // Tamper in the middle: hold the aim at one edge for a stretch of the run.
    const tampered = game.moves.map((m, i) => (i >= 100 && i < 200 ? { ...m, aimX: 1023 } : m));
    expect(core.encodeMoves(tampered)).not.toBe(core.encodeMoves(game.moves));
    const real = replayOf(TODAY, tampered);
    // The edited aim lets the enemy through, so the tampered run never finishes on this board.
    expect(real).toMatchObject({ valid: true, finished: false, score: 0 });
    const res = await submit(call, "forger", TODAY, tampered);
    expect(res.status).toBe(422);
    expect(res.json.error.code).toBe("invalid_replay");
    const board = await call("forger", "GET", `${G}/daily/leaderboard?date=${TODAY}`);
    expect(board.json.total).toBe(0);
  });

  it("rejects a move after the end, an unfinished run and broken encodings", async () => {
    const { call } = app();
    const game = play(TODAY, "sweep");
    const extra: Move = { ticks: 5, aimX: 512, swap: false, fireChampion: false };
    const cases: [string, readonly Move[]][] = [
      ["a move after the end", [...game.moves, extra]],
      ["an unfinished run", game.moves.slice(0, 20)],
    ];
    for (const [name, moves] of cases) {
      const res = await submit(call, "p", TODAY, moves);
      expect([name, res.status]).toEqual([name, 422]);
      expect(res.json.error.code).toBe("invalid_replay");
    }
    const encodings: [string, string][] = [
      ["a stray move after the end", `${core.encodeMoves(game.moves)}E`],
      ["a cut-short varint", "g"],
      ["foreign characters", "!!!"],
      ["a value past the 17-bit move range", encodeInts([131_072])],
      ["a 31-tick segment code", encodeInts([31])],
    ];
    for (const [name, encoded] of encodings) {
      const res = await call("p", "POST", `${G}/daily`, { date: TODAY, moves: encoded });
      expect([name, res.status, res.json.error.code]).toEqual([name, 422, "invalid_replay"]);
    }
    const empty = await call("p", "POST", `${G}/daily`, { date: TODAY, moves: "" });
    expect(empty.status).toBe(400);
    expect((await call("p", "GET", `${G}/daily/leaderboard?date=${TODAY}`)).json.total).toBe(0);
  });

  it("does not rank a lost run: it replays to a finished game that scores 0", async () => {
    const { call } = app();
    const lost = play(TODAY, "idle");
    expect(lost.battle.status).not.toBe(PLAYING);
    expect(replayOf(TODAY, lost.moves)).toMatchObject({ valid: true, finished: true, score: 0 });
    const res = await submit(call, "loser", TODAY, lost.moves);
    expect(res.status).toBe(422);
    expect(res.json.error.code).toBe("invalid_replay");
    expect((await call("loser", "GET", `${G}/daily/leaderboard?date=${TODAY}`)).json.total).toBe(0);
  });

  it("judges a log on the board of the submitted date (wrong date seed)", async () => {
    const { call } = app();
    expect(core.dailySeed(TODAY)).not.toBe(core.dailySeed(YESTERDAY));
    const yesterdays = play(YESTERDAY, "sweep");
    const own = await submit(call, "p", YESTERDAY, yesterdays.moves);
    expect(own.status).toBe(200);
    expect(own.json.score).toBe(core.scoreOf(yesterdays.battle));

    // The same input log is replayed on today's board, where it does not even finish.
    expect(replayOf(TODAY, yesterdays.moves)).toMatchObject({ valid: true, finished: false });
    const res = await submit(call, "q", TODAY, yesterdays.moves);
    expect(res.status).toBe(422);
    expect(res.json.error.code).toBe("invalid_replay");
    expect((await call("q", "GET", `${G}/daily/leaderboard?date=${TODAY}`)).json.total).toBe(0);
  });

  it("refuses dates outside today and yesterday and malformed dates", async () => {
    const { call } = app();
    const game = play(TODAY, "sweep");
    const old = await submit(call, "p", "2026-12-01", game.moves);
    expect([old.status, old.json.error.code]).toEqual([422, "date_out_of_window"]);
    const tomorrow = await submit(call, "p", "2026-12-14", game.moves);
    expect(tomorrow.json.error.code).toBe("date_out_of_window");
    const bad = await submit(call, "p", "12/13/2026", game.moves);
    expect(bad.status).toBe(400);
  });

  it("keeps the better of two genuine runs and orders the leaderboard by replayed score", async () => {
    const { call } = app();
    const strong = play(TODAY, "sweep").moves;
    const weak = lazy(TODAY);
    const strongScore = replayOf(TODAY, strong).score;
    const weakResult = replayOf(TODAY, weak);
    expect(weakResult.valid && weakResult.finished && weakResult.score > 0).toBe(true);
    expect(weakResult.score).not.toBe(strongScore);
    const [loser, winner] = strongScore > weakResult.score ? [weak, strong] : [strong, weak];
    const winnerScore = Math.max(strongScore, weakResult.score);
    const loserScore = Math.min(strongScore, weakResult.score);

    expect((await submit(call, "a", TODAY, loser)).json).toMatchObject({ accepted: true, rank: 1 });
    expect((await submit(call, "b", TODAY, winner)).json).toMatchObject({
      accepted: true,
      rank: 1,
    });
    const board = await call("a", "GET", `${G}/daily/leaderboard?date=${TODAY}`);
    expect(board.json.entries.map((e: { score: number }) => e.score)).toEqual([
      winnerScore,
      loserScore,
    ]);
    expect(board.json.entries.map((e: { isMe: boolean }) => e.isMe)).toEqual([false, true]);
    expect(board.json.me).toMatchObject({ score: loserScore, rank: 2 });

    const better = await submit(call, "a", TODAY, winner);
    expect(better.json).toMatchObject({
      accepted: true,
      improved: true,
      score: winnerScore,
      rank: 1,
    });
    const worse = await submit(call, "a", TODAY, loser);
    expect(worse.json).toMatchObject({ accepted: false, score: winnerScore });
  });
});

describe("Crowd Cannon replay cost and limits", () => {
  const timed = <T>(run: () => T): { value: T; ms: number } => {
    const t0 = performance.now();
    const value = run();
    return { value, ms: performance.now() - t0 };
  };

  it("replays the longest genuine daily logs well under the budget", () => {
    // The sweep bot on a month of boards: take the log with the most input segments and ticks.
    let longest: { date: string; moves: Move[]; ticks: number } | null = null;
    for (let day = 1; day <= 31; day += 1) {
      const date = `2026-12-${String(day).padStart(2, "0")}`;
      const game = play(date, "sweep");
      if (longest === null || game.battle.tick > longest.ticks) {
        longest = { date, moves: game.moves, ticks: game.battle.tick };
      }
    }
    if (longest === null) throw new Error("no game");
    expect(longest.moves.length).toBeGreaterThan(300);
    const { value, ms } = timed(() => replayOf(longest.date, longest.moves));
    expect(value).toMatchObject({ valid: true, finished: true });
    expect(ms).toBeLessThan(REPLAY_BUDGET_MS);
  });

  it("replays a battle of the full MAX_RUN_TICKS under the budget (worst case of any log)", () => {
    // No submitted log can run longer than MAX_RUN_TICKS ticks (the battle is lost there), so this
    // is the ceiling of one replay: a daily battle whose tower never falls, played to the timeout.
    for (const date of [TODAY, YESTERDAY, "2026-12-10", "2026-12-29"]) {
      const seed = core.dailySeed(date);
      const level = { ...generateLevel(seed), towerHits: 1_000_000 };
      const battle = createBattle(level, dailyLoadout(seed), seed);
      const bot = createBot("sweep");
      const { ms } = timed(() => {
        while (battle.status === PLAYING) step(battle, bot(battle));
      });
      expect(battle.tick).toBe(MAX_RUN_TICKS);
      expect(ms).toBeLessThan(REPLAY_BUDGET_MS);
    }
  });

  it("answers a max-length input log (MAX_MOVES segments) fast, and refuses one more", async () => {
    const { call } = app();
    const segment = (i: number): Move => ({
      ticks: 1 + (i % 31),
      aimX: (i * 37) % 1024,
      swap: i % 29 === 0,
      fireChampion: i % 53 === 0,
    });
    const maxLog = Array.from({ length: MAX_MOVES }, (_, i) => segment(i));
    expect(core.encodeMoves(maxLog).length).toBeLessThan(MAX_ENCODED_LENGTH);
    const t0 = performance.now();
    const res = await submit(call, "p", TODAY, maxLog);
    expect(performance.now() - t0).toBeLessThan(REPLAY_BUDGET_MS);
    // The battle ends long before 4000 segments, so the rest of the log is a "move after end".
    expect(res.status).toBe(422);
    expect(res.json.error.code).toBe("invalid_replay");

    const tooMany = Array.from({ length: MAX_MOVES + 1 }, (_, i) => segment(i));
    const refused = await call("p", "POST", `${G}/daily`, {
      date: TODAY,
      moves: core.encodeMoves(tooMany),
    });
    expect(refused.status).toBe(422);
    expect(core.replay(core.dailySeed(TODAY), tooMany, DAILY_OPTIONS)).toMatchObject({
      valid: false,
      reason: "too_long",
    });
  });
});

describe("Crowd Cannon cloud save and account deletion", () => {
  const SAVE = `${G}/save`;

  it("accepts a save the core validates and hands it back", async () => {
    const { call } = app();
    const save = { ...core.emptySave(), coins: 120, gems: 3 };
    const put = await call("p", "PUT", SAVE, {
      baseRevision: 0,
      version: core.saveVersion,
      payload: save,
    });
    expect(put.status).toBe(200);
    expect(put.json).toMatchObject({
      status: "ok",
      save: { revision: 1, version: core.saveVersion },
    });
    const got = await call("p", "GET", SAVE);
    expect(got.json.save.payload).toMatchObject({ coins: 120, gems: 3 });
  });

  it("rejects saves the core's validator refuses", async () => {
    const { call } = app();
    const empty = core.emptySave();
    const bad: [string, unknown][] = [
      ["not an object", "hello"],
      ["negative coins", { ...empty, coins: -5 }],
      ["wrong star count", { ...empty, stars: [1, 2, 3] }],
      ["star above 3", { ...empty, stars: empty.stars.map(() => 4) }],
      ["unowned equipped champion", { ...empty, equippedChampion: 3 }],
      ["unknown track level", { ...empty, tracks: { ...empty.tracks, fire: 999 } }],
    ];
    for (const [name, payload] of bad) {
      expect(core.validateSave(payload).ok, name).toBe(false);
      const res = await call("p", "PUT", SAVE, {
        baseRevision: 0,
        version: core.saveVersion,
        payload,
      });
      expect([name, res.status]).toEqual([name, 400]);
    }
    expect((await call("p", "GET", SAVE)).json.save).toBeNull();
  });

  it("answers a stale revision with the server copy", async () => {
    const { call } = app();
    const first = { ...core.emptySave(), coins: 1 };
    await call("p", "PUT", SAVE, { baseRevision: 0, version: core.saveVersion, payload: first });
    const stale = await call("p", "PUT", SAVE, {
      baseRevision: 0,
      version: core.saveVersion,
      payload: { ...core.emptySave(), coins: 2 },
    });
    expect(stale.status).toBe(409);
    expect(stale.json).toMatchObject({ status: "conflict", save: { revision: 1 } });
  });

  const populate = async (call: Call, uid: string, slug: string) => {
    await call(uid, "PUT", `/${slug}/profile`, { displayName: `Name ${slug}` });
    const emptySave = defaultArcadeRegistry.get(slug)?.core.emptySave();
    const saveVersion = defaultArcadeRegistry.get(slug)?.core.saveVersion;
    await call(uid, "PUT", `/${slug}/save`, {
      baseRevision: 0,
      version: saveVersion,
      payload: emptySave,
    });
  };

  it("deletes this game's profile, save and daily results and keeps other games and players", async () => {
    const { call, store, removed } = app();
    const game = play(TODAY, "sweep");
    for (const uid of ["u1", "u2"]) {
      await populate(call, uid, GAME);
      await populate(call, uid, "tide-tiles");
      expect((await submit(call, uid, TODAY, game.moves)).status).toBe(200);
    }
    expect((await call("u1", "DELETE", `${G}/account`)).json).toEqual({ deleted: true });

    expect((await call("u1", "GET", SAVE)).json.save).toBeNull();
    expect((await call("u1", "GET", `${G}/profile`)).json.profile.displayName).toBeNull();
    const board = await call("u1", "GET", `${G}/daily/leaderboard?date=${TODAY}`);
    expect(board.json.me).toBeNull();
    expect(board.json.total).toBe(1);
    // The other game of u1 and the other player's rows are untouched, and the sign-in stays.
    expect((await call("u1", "GET", "/tide-tiles/save")).json.save.revision).toBe(1);
    expect((await call("u2", "GET", SAVE)).json.save.revision).toBe(1);
    expect(removed).toEqual([]);
    expect(await store.hasAnyData("u1")).toBe(true);
  });

  it("deletes everything with the account, the crowd-cannon rows included", async () => {
    const { call, store, removed } = app();
    const game = play(TODAY, "sweep");
    await populate(call, "u1", GAME);
    await submit(call, "u1", TODAY, game.moves);
    expect(await store.hasAnyData("u1")).toBe(true);
    expect((await call("u1", "DELETE", "/account")).json).toEqual({ deleted: true });
    expect(await store.hasAnyData("u1")).toBe(false);
    expect((await call("u1", "GET", `${G}/daily/leaderboard?date=${TODAY}`)).json.me).toBeNull();
    expect(removed).toEqual(["u1"]);
  });
});
