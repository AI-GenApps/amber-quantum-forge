import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { performance } from "node:perf_hooks";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { signAccessToken } from "../../src/lib/jwt";
import {
  REPO_ROOT,
  type ServerProcess,
  type Service,
  startPostgres,
  startRedis,
  startServer,
} from "./infra";
import { WsClient } from "./ws-client";

/**
 * Cross-instance realtime check against REAL infrastructure: a local
 * redis-server, a local PostgreSQL with the chess migration, and TWO separate
 * server processes sharing both. One WebSocket client per process plays a game;
 * every move must reach the opponent on the other process within 300 ms, a
 * dropped client must replay exactly what it missed, and presence must follow
 * connects and disconnects. Run with `bun run test:realtime`.
 */
const enabled = process.env.REDIS_INTEGRATION === "1";
if (!enabled) {
  console.warn(
    "[chess-realtime] SKIPPED: set REDIS_INTEGRATION=1 (needs redis-server, initdb/pg_ctl and bun on PATH; `bun run test:realtime` does this).",
  );
}
const suite = describe.skipIf(!enabled);
if (enabled) vi.setConfig({ testTimeout: 90_000, hookTimeout: 120_000 });

const LATENCY_BUDGET_MS = 300;
const EVIDENCE_DIR = join(REPO_ROOT, ".agents/resources/2026-12-11/chess-release/M4");
const SECRET = process.env.API_JWT_SECRET ?? "";

const tokenFor = (uid: string) =>
  signAccessToken({
    sub: uid,
    uid,
    email: null,
    emailVerified: false,
    provider: "anonymous",
    admin: false,
  });

// Opening used for the alternating moves (legal in order; ply 1 = white).
const LINE = ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "g8f6", "d2d3", "f8c5", "c2c3", "d7d6"];

suite("chess realtime across two server processes with Redis", () => {
  let redis: Service & { version: string };
  let pg: Service & { version: string };
  let a: ServerProcess;
  let b: ServerProcess;
  const open: WsClient[] = [];
  const latencies: Array<{ label: string; ms: number }> = [];
  const notes: string[] = [];
  let moveCounter = 0;

  beforeAll(async () => {
    redis = await startRedis();
    pg = await startPostgres();
    const env = { databaseUrl: pg.url, redisUrl: redis.url, apiJwtSecret: SECRET };
    [a, b] = await Promise.all([startServer("instance-a", env), startServer("instance-b", env)]);
    notes.push(`redis: ${redis.version}`, `postgres: ${pg.version}`);
    notes.push(`server A pid ${a.pid} port ${a.port} fanout ${a.fanout}`);
    notes.push(`server B pid ${b.pid} port ${b.port} fanout ${b.fanout}`);
  });

  afterAll(async () => {
    for (const client of open) client.kill();
    await Promise.allSettled([a?.stop(), b?.stop()]);
    await Promise.allSettled([pg?.stop(), redis?.stop()]);
    if (!enabled) return;
    mkdirSync(EVIDENCE_DIR, { recursive: true });
    const sorted = latencies.map((l) => l.ms).sort((x, y) => x - y);
    const pick = (q: number) =>
      sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;
    writeFileSync(
      join(EVIDENCE_DIR, "integration-latency.json"),
      `${JSON.stringify(
        {
          budgetMs: LATENCY_BUDGET_MS,
          samples: latencies.map((l) => ({ ...l, ms: Math.round(l.ms * 10) / 10 })),
          p50Ms: Math.round(pick(0.5) * 10) / 10,
          p95Ms: Math.round(pick(0.95) * 10) / 10,
          maxMs: Math.round((sorted[sorted.length - 1] ?? 0) * 10) / 10,
          environment: notes,
        },
        null,
        2,
      )}\n`,
    );
  });

  const http = async (
    server: ServerProcess,
    uid: string,
    method: string,
    path: string,
    body?: unknown,
  ) => {
    const response = await fetch(`${server.base}/api/games/chess${path}`, {
      method,
      headers: {
        authorization: `Bearer ${await tokenFor(uid)}`,
        "content-type": "application/json",
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: response.status, json: (await response.json()) as any };
  };

  const connect = async (server: ServerProcess, uid: string, how: "query" | "protocol") => {
    const token = await tokenFor(uid);
    const url = `ws://127.0.0.1:${server.port}/api/chess/ws`;
    const client =
      how === "query"
        ? await WsClient.open(`${url}?token=${token}`)
        : await WsClient.open(url, ["chess.v1", `bearer.${token}`]);
    open.push(client);
    return client;
  };

  const joinMatch = async (client: WsClient, matchId: string, lastSeq?: number) => {
    const ref = `join-${client.frames.length}`;
    client.send({ t: "join", matchId, ref, ...(lastSeq === undefined ? {} : { lastSeq }) });
    await client.waitFor(
      (frames) => frames.some((e) => e.frame.t === "ack" && e.frame.ref === ref),
      "join ack",
    );
  };

  const move = (client: WsClient, uci: string, expectedSeq: number) =>
    client.send({
      t: "move",
      clientMoveId: `it-move-${String(++moveCounter).padStart(6, "0")}`,
      uci,
      expectedSeq,
      thinkMs: 0,
    });

  it("plays a game across processes with sub-300ms delivery and gap-free reconnect replay", async () => {
    // Setup through the HTTP routes of two different processes.
    const room = await http(a, "alice", "POST", "/rooms", {
      baseSeconds: 300,
      incrementSeconds: 0,
      rated: false,
      color: "white",
    });
    expect(room.status).toBe(201);
    const joined = await http(b, "bob", "POST", `/rooms/${room.json.room.code}/join`);
    expect(joined.status).toBe(200);
    const matchId = joined.json.match.id as string;

    // Alice on A (token in the query), Bob on B (token in the sub-protocol).
    const alice = await connect(a, "alice", "query");
    const bob = await connect(b, "bob", "protocol");
    expect(bob.protocol).toBe("chess.v1");
    await joinMatch(alice, matchId);
    await joinMatch(bob, matchId);
    expect(alice.of("snapshot")[0]?.frame).toMatchObject({
      seq: 1,
      fanout: "redis",
      match: { yourColor: "white" },
    });
    expect(bob.of("snapshot")[0]?.frame).toMatchObject({
      seq: 1,
      fanout: "redis",
      match: { yourColor: "black" },
    });
    await alice.waitFor(
      (frames) => frames.some((e) => e.frame.t === "presence" && e.frame.white && e.frame.black),
      "presence of both",
    );

    // Alternating moves, each sent on its own process, timed until the other side receives it.
    let seq = 1;
    for (const [index, uci] of LINE.entries()) {
      const mover = index % 2 === 0 ? alice : bob;
      const listener = index % 2 === 0 ? bob : alice;
      const sentAt = move(mover, uci, seq);
      seq += 1;
      const receivedAt = await listener.eventAt(seq);
      const ms = receivedAt - sentAt;
      latencies.push({
        label: `ply ${index + 1} ${uci} (${index % 2 === 0 ? "A to B" : "B to A"})`,
        ms,
      });
      expect(ms, `ply ${index + 1} took ${ms.toFixed(1)} ms`).toBeLessThan(LATENCY_BUDGET_MS);
      await mover.eventAt(seq); // the mover sees its own event too
    }
    expect(seq).toBe(1 + LINE.length);
    // Every event was followed by a clock frame on both sides.
    expect(alice.of("clock").length).toBeGreaterThanOrEqual(LINE.length);
    expect(bob.of("clock").at(-1)?.frame).toMatchObject({ running: true, turn: "white" });

    // A move over plain HTTP on process B reaches Alice's socket on process A.
    const httpSentAt = performance.now();
    const httpMove = await http(b, "alice", "POST", `/matches/${matchId}/move`, {
      clientMoveId: `it-http-${++moveCounter}`.padEnd(12, "0"),
      uci: "b1d2",
      expectedSeq: seq,
      thinkMs: 0,
    });
    expect(httpMove.status).toBe(200);
    seq += 1;
    const httpSeenAt = await alice.eventAt(seq);
    await bob.eventAt(seq);
    latencies.push({
      label: "HTTP move on B (request included) to WS client on A",
      ms: httpSeenAt - httpSentAt,
    });
    expect(httpSeenAt - httpSentAt).toBeLessThan(LATENCY_BUDGET_MS);

    // Forced disconnect: Bob's network drops. Alice sees presence flip, then keeps playing.
    const bobSeenBeforeDrop = bob.events().map((e) => e.seq);
    const framesBeforeDrop = alice.frames.length;
    bob.kill();
    await alice.waitFor(
      (frames) =>
        frames
          .slice(framesBeforeDrop)
          .some((e) => e.frame.t === "presence" && e.frame.black === false),
      "presence: black offline",
    );
    const lastSeenByBob = Math.max(...bobSeenBeforeDrop);
    expect(lastSeenByBob).toBe(seq);
    // Bob is to move; Alice chats twice, so the log grows with two chat events Bob misses.
    alice.send({ t: "chat", phraseId: "take_your_time" });
    seq += 1;
    await alice.eventAt(seq);
    alice.send({ t: "chat", phraseId: "good_luck" });
    seq += 1;
    await alice.eventAt(seq);

    // Bob reconnects to the OTHER process (A) and asks to resume after what he saw.
    const bob2 = await connect(a, "bob", "query");
    await joinMatch(bob2, matchId, lastSeenByBob);
    const replay = bob2.events();
    expect(replay.map((e) => e.seq)).toEqual([lastSeenByBob + 1, lastSeenByBob + 2]);
    expect(replay.every((e) => e.replay === true && e.type === "chat")).toBe(true);
    expect(bob2.of("snapshot")[0]?.frame.seq).toBe(seq);
    // Across both connections Bob's log has no gap and no duplicate.
    const everSeen = [
      ...bobSeenBeforeDrop.filter((s, i, all) => all.indexOf(s) === i),
      ...replay.map((e) => e.seq),
    ];
    expect(everSeen).toEqual(Array.from({ length: seq - 1 }, (_, i) => i + 2));

    // Live play resumes: Bob answers on A, Alice (on A too now) and a fresh Bob check agree.
    const framesBeforeResume = alice.frames.length;
    const resumedAt = move(bob2, "c6d4", seq);
    seq += 1;
    const aliceGot = await alice.eventAt(seq);
    latencies.push({ label: "after reconnect: Bob(A) to Alice(A)", ms: aliceGot - resumedAt });
    expect(aliceGot - resumedAt).toBeLessThan(LATENCY_BUDGET_MS);
    await alice.waitFor(
      (frames) =>
        frames
          .slice(framesBeforeResume - 1)
          .some((e) => e.frame.t === "presence" && e.frame.black === true),
      "presence: black back",
    );

    // Duplicate and gap checks on Alice's whole log.
    const aliceSeqs = alice.events().map((e) => e.seq);
    expect(aliceSeqs).toEqual(Array.from({ length: seq - 1 }, (_, i) => i + 2));
    expect(new Set(aliceSeqs).size).toBe(aliceSeqs.length);
  });

  it("rejects unauthenticated sockets and non-participants", async () => {
    const room = await http(a, "carol", "POST", "/rooms", {
      baseSeconds: 300,
      incrementSeconds: 0,
      rated: false,
    });
    const joined = await http(b, "dave", "POST", `/rooms/${room.json.room.code}/join`);
    const matchId = joined.json.match.id as string;

    await expect(WsClient.open(`ws://127.0.0.1:${a.port}/api/chess/ws`)).rejects.toThrow(/401/);
    await expect(
      WsClient.open(`ws://127.0.0.1:${b.port}/api/chess/ws?token=forged.token.value`),
    ).rejects.toThrow(/401/);
    const strangerToken = await tokenFor("mallory");
    await expect(
      WsClient.open(
        `ws://127.0.0.1:${a.port}/api/chess/ws?token=${strangerToken}&matchId=${matchId}`,
      ),
    ).rejects.toThrow(/403/);

    // Without matchId in the URL the socket opens, but join is refused and the socket closed.
    const mallory = await connect(b, "mallory", "query");
    mallory.send({ t: "join", matchId });
    expect(await mallory.waitClosed()).toBe(4403);
    expect(mallory.of("error")[0]?.frame).toMatchObject({ code: "chess_not_a_player" });
    expect(mallory.of("snapshot")).toHaveLength(0);
  });

  it("publishes events made on a process that never opened a socket (lazy publisher, HTTP only)", async () => {
    // Process C models the Next.js catch-all bundle: no WebSocket route has run in it, so the
    // realtime module is untouched at startup. Its first published event must create the
    // Redis connections and XADD, so a socket on process A hears it without any Postgres tail.
    const env = { databaseUrl: pg.url, redisUrl: redis.url, apiJwtSecret: SECRET };
    const httpOnly = await startServer("instance-http-only", { ...env, lazyPublisher: true });
    try {
      const health = async () =>
        (await (await fetch(`${httpOnly.base}/health`)).json()) as { realtimeStarted: boolean };
      expect((await health()).realtimeStarted).toBe(false);

      const room = await http(httpOnly, "gina", "POST", "/rooms", {
        baseSeconds: 300,
        incrementSeconds: 0,
        rated: false,
        color: "white",
      });
      expect(room.status).toBe(201);
      const joined = await http(httpOnly, "hank", "POST", `/rooms/${room.json.room.code}/join`);
      expect(joined.status).toBe(200);
      const matchId = joined.json.match.id as string;
      expect((await health()).realtimeStarted).toBe(true);

      const gina = await connect(a, "gina", "query");
      await joinMatch(gina, matchId);
      expect(gina.of("snapshot")[0]?.frame).toMatchObject({ seq: 1, fanout: "redis" });

      const sentAt = performance.now();
      const moved = await http(httpOnly, "gina", "POST", `/matches/${matchId}/move`, {
        clientMoveId: "it-lazy-0001",
        uci: "e2e4",
        expectedSeq: 1,
        thinkMs: 0,
      });
      expect(moved.status).toBe(200);
      const seenAt = await gina.eventAt(2);
      latencies.push({
        label: "HTTP move on socketless process C (lazy publisher) to WS client on A",
        ms: seenAt - sentAt,
      });
      expect(seenAt - sentAt).toBeLessThan(LATENCY_BUDGET_MS);

      // A second HTTP-only action (resign) on C is fanned out the same way.
      const resigned = await http(httpOnly, "hank", "POST", `/matches/${matchId}/resign`);
      expect(resigned.status).toBe(200);
      await gina.waitFor(
        (frames) => frames.some((e) => e.frame.t === "event" && e.frame.seq === 3),
        "resign event from C",
        3_000,
      );
    } finally {
      await httpOnly.stop();
    }
  });

  it("serves state without Redis (single-instance fallback) from the same code", async () => {
    // A third process without REDIS_URL uses the in-process bus and tails Postgres.
    const env = { databaseUrl: pg.url, apiJwtSecret: SECRET };
    const solo = await startServer("instance-solo", env);
    try {
      expect(solo.fanout).toBe("local");
      const room = await http(solo, "erin", "POST", "/rooms", {
        baseSeconds: 300,
        incrementSeconds: 0,
        rated: false,
        color: "white",
      });
      const joined = await http(solo, "frank", "POST", `/rooms/${room.json.room.code}/join`);
      const matchId = joined.json.match.id as string;
      const erin = await connect(solo, "erin", "query");
      const frank = await connect(solo, "frank", "query");
      await joinMatch(erin, matchId);
      await joinMatch(frank, matchId);
      expect(frank.of("snapshot")[0]?.frame).toMatchObject({ fanout: "local" });
      const sentAt = move(erin, "e2e4", 1);
      const at = await frank.eventAt(2);
      latencies.push({ label: "no Redis: same process", ms: at - sentAt });
      expect(at - sentAt).toBeLessThan(LATENCY_BUDGET_MS);

      // A move written through process A/B (shared Postgres, not this process's bus) is found by the Postgres tail.
      const other = await http(a, "frank", "POST", `/matches/${matchId}/move`, {
        clientMoveId: "it-cross-0001",
        uci: "e7e5",
        expectedSeq: 2,
        thinkMs: 0,
      });
      expect(other.status).toBe(200);
      const tailed = await erin.eventAt(3, 8_000);
      expect(tailed).toBeGreaterThan(0);
    } finally {
      await solo.stop();
    }
  });
});
