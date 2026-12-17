import { afterEach, describe, expect, it } from "bun:test";
import {
  createNonceCache,
  type DeadlineRef,
  RELAY_BEARER_PREFIX,
  RELAY_PUBLISH_PATH,
  RELAY_SUBPROTOCOL,
  RELAY_WS_PATH,
  type ServerFrame,
  signatureHeaders,
  signRelayToken,
  signRequest,
} from "@repo/match-core";
import { Hono } from "hono";
import { AdvanceRegistry } from "../../../packages/api/src/games/match/advance-registry";
import { createAdvanceRoute } from "../../../packages/api/src/games/match/advance-route";
import { readMatchConfig } from "../../../packages/api/src/games/match/config";
import { MemoryMatchScheduler } from "../../../packages/api/src/games/match/memory-scheduler";
import { MemoryMatchTelemetry } from "../../../packages/api/src/games/match/memory-telemetry";
import { HttpAdvanceClient } from "../src/advance-client";
import { createRelayApp } from "../src/app";
import { silentLogger } from "../src/log";
import { RoomRegistry } from "../src/rooms";
import { DeadlineScheduler } from "../src/scheduler";
import type { DeadlineRow, DeadlineSource } from "../src/scheduler-ports";
import { startRelayServer } from "../src/server";
import { FakeListener, FakeLock, LockHub } from "./support";

/// End to end, in process: the real relay server and sockets, the real scheduler and advance
/// client, and the API's real advance route over its in-memory adapters.

const HMAC_SECRET = "relay-hmac-secret-0123456789abcdef0123";
const TOKEN_SECRET = "relay-token-secret-0123456789abcdef01";

const cleanups: Array<() => Promise<void> | void> = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

function until<T>(read: () => T | undefined | false, timeoutMs = 3_000): Promise<T> {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const poll = () => {
      const value = read();
      if (value) return resolve(value);
      if (Date.now() - started > timeoutMs) return reject(new Error("timed out"));
      setTimeout(poll, 10);
    };
    poll();
  });
}

function startRelay(options: { seqBase?: number } = {}) {
  const rooms = new RoomRegistry({ seqBase: options.seqBase ?? 0 });
  const app = createRelayApp({
    rooms,
    hmacSecret: HMAC_SECRET,
    nonces: createNonceCache(),
    probe: { pingDatabase: async () => {}, isLeader: () => true },
    version: "e2e",
    log: silentLogger,
  });
  const server = startRelayServer({
    app,
    rooms,
    tokenSecret: TOKEN_SECRET,
    log: silentLogger,
    port: 0,
    maxSockets: 100,
    maxSocketsPerRoom: 8,
  });
  cleanups.push(() => server.stop());
  return { rooms, server, base: `http://127.0.0.1:${server.port}` };
}

async function publish(base: string, gameId: string, matchId: string, payload: unknown) {
  const body = JSON.stringify({ gameId, matchId, payload });
  const signature = await signRequest(HMAC_SECRET, body);
  return fetch(`${base}${RELAY_PUBLISH_PATH}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...signatureHeaders(signature) },
    body,
  });
}

async function token(matchId: string, seat = 0) {
  return signRelayToken(TOKEN_SECRET, { sub: `seat_${seat}`, gameId: "ludo", matchId, seat });
}

async function openSocket(base: string, bearer: string) {
  const ws = new WebSocket(`${base.replace("http", "ws")}${RELAY_WS_PATH}`, [
    RELAY_SUBPROTOCOL,
    `${RELAY_BEARER_PREFIX}${bearer}`,
  ]);
  const frames: ServerFrame[] = [];
  ws.addEventListener("message", (event) => frames.push(JSON.parse(String(event.data))));
  cleanups.push(() => ws.close());
  await new Promise<void>((resolve, reject) => {
    ws.addEventListener("open", () => resolve());
    ws.addEventListener("error", () => reject(new Error("socket error")));
  });
  return { ws, frames };
}

describe("publish to socket", () => {
  it("delivers a published frame to a joined client, with the negotiated sub-protocol", async () => {
    const { base } = startRelay();
    const { ws, frames } = await openSocket(base, await token("m1"));
    expect(ws.protocol).toBe(RELAY_SUBPROTOCOL);
    ws.send(JSON.stringify({ type: "join", lastSeq: 0 }));
    await until(() => frames.find((f) => f.type === "hello"));

    const response = await publish(base, "ludo", "m1", { board: "state-1" });
    expect(response.status).toBe(200);
    const event = await until(() => frames.find((f) => f.type === "event"));
    expect(event).toEqual({ type: "event", seq: 1, payload: { board: "state-1" } });

    ws.send(JSON.stringify({ type: "ping" }));
    await until(() => frames.find((f) => f.type === "pong"));
  });

  it("resumes from the ring buffer after a reconnect", async () => {
    const { base } = startRelay();
    await publish(base, "ludo", "m2", "one");
    await publish(base, "ludo", "m2", "two");
    await publish(base, "ludo", "m2", "three");
    const { ws, frames } = await openSocket(base, await token("m2"));
    ws.send(JSON.stringify({ type: "join", lastSeq: 1 }));
    await until(() => frames.filter((f) => f.type === "event").length === 2);
    expect(frames.filter((f) => f.type === "event")).toEqual([
      { type: "event", seq: 2, payload: "two" },
      { type: "event", seq: 3, payload: "three" },
    ]);
  });

  it("refuses an upgrade without a valid token", async () => {
    const { base } = startRelay();
    await expect(openSocket(base, "not-a-token")).rejects.toThrow();
    const unsigned = await fetch(`${base}${RELAY_PUBLISH_PATH}`, { method: "POST", body: "{}" });
    expect(unsigned.status).toBe(401);
  });

  it("answers resync_required after the relay restarted", async () => {
    const first = startRelay({ seqBase: 1_000 });
    await publish(first.base, "ludo", "m3", "a");
    await publish(first.base, "ludo", "m3", "b");
    const seen = await openSocket(first.base, await token("m3"));
    seen.ws.send(JSON.stringify({ type: "join", lastSeq: 0 }));
    await until(() => seen.frames.find((f) => f.type === "hello"));
    await publish(first.base, "ludo", "m3", "c");
    await until(() => seen.frames.find((f) => f.type === "event"));
    const lastSeq = (seen.frames.find((f) => f.type === "event") as { seq: number }).seq;

    // A new process: empty rooms, sequence numbers above the old ones.
    const second = startRelay({ seqBase: 9_000 });
    const resumed = await openSocket(second.base, await token("m3"));
    resumed.ws.send(JSON.stringify({ type: "join", lastSeq }));
    const resync = await until(() => resumed.frames.find((f) => f.type === "resync_required"));
    expect(resync).toEqual({ type: "resync_required", seq: 9_000 });
  });
});

describe("deadline to advance", () => {
  /** The relay scheduler wired to the API's advance route over in-memory adapters. */
  function wire() {
    const store = new MemoryMatchScheduler();
    const listener = new FakeListener();
    // The table's NOTIFY trigger: every write or delete announces the key.
    const upsert = store.upsert.bind(store);
    store.upsert = async (tx, ref) => {
      await upsert(tx, ref);
      listener.emit(`${ref.gameId}:${ref.kind}:${ref.id}`);
    };
    const apply = store.apply.bind(store);
    store.apply = async (key, next, observed) => {
      await apply(key, next, observed);
      listener.emit(`${key.gameId}:${key.kind}:${key.id}`);
    };

    const registry = new AdvanceRegistry();
    const advanced: Array<{ id: string; version: number | undefined }> = [];
    registry.register({
      gameId: "ludo",
      async advance(key) {
        advanced.push({ id: key.id, version: key.version });
        return { next: null };
      },
    });
    const api = new Hono().route(
      "/api/games",
      createAdvanceRoute({
        registry,
        deadlines: store,
        telemetry: new MemoryMatchTelemetry(),
        maintenance: { pruneTelemetry: async () => 0, pruneNonces: async () => 0 },
        nonces: createNonceCache(),
        config: readMatchConfig({ MATCH_RELAY_HMAC_SECRET: HMAC_SECRET }),
        authenticate: async () => null,
      }),
    );
    const source: DeadlineSource = {
      async loadDue(untilMs, limit) {
        return store
          .all()
          .filter((ref) => Date.parse(ref.dueAt) <= untilMs)
          .slice(0, limit)
          .map(toRow);
      },
      async find(key) {
        const ref = await store.find({ gameId: key.gameId, kind: key.kind, id: key.subjectId });
        return ref ? toRow(ref) : null;
      },
      async findMany(keys) {
        const rows: DeadlineRow[] = [];
        for (const key of keys) {
          const ref = await store.find({ gameId: key.gameId, kind: key.kind, id: key.subjectId });
          if (ref) rows.push(toRow(ref));
        }
        return rows;
      },
    };
    const scheduler = new DeadlineScheduler({
      source,
      lock: new FakeLock(new LockHub(), "e2e"),
      listener,
      advance: new HttpAdvanceClient({
        baseUrl: "http://api.test",
        hmacSecret: HMAC_SECRET,
        fetchImpl: ((url: string, init: RequestInit) =>
          api.fetch(new Request(url, init))) as unknown as typeof fetch,
      }),
      log: silentLogger,
    });
    cleanups.push(() => scheduler.stop(100));
    return { store, scheduler, advanced };
  }

  function toRow(ref: DeadlineRef) {
    return {
      gameId: ref.gameId,
      kind: ref.kind,
      subjectId: ref.id,
      dueAtMs: Date.parse(ref.dueAt),
      version: ref.version,
    };
  }

  it("calls advance exactly once when an inserted deadline falls due", async () => {
    const { store, scheduler, advanced } = wire();
    await scheduler.start();
    await store.upsert(null, {
      gameId: "ludo",
      kind: "match",
      id: "prod:m1",
      dueAt: new Date(Date.now() + 250).toISOString(),
      version: 2,
    });
    await until(() => advanced.length === 1);
    expect(advanced).toEqual([{ id: "prod:m1", version: 2 }]);
    // The API cleared the row; nothing fires again.
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(advanced).toHaveLength(1);
    expect(await store.find({ gameId: "ludo", kind: "match", id: "prod:m1" })).toBeNull();
  });

  it("does not call advance for a deadline that was cleared before it fell due", async () => {
    const { store, scheduler, advanced } = wire();
    await scheduler.start();
    const key = { gameId: "ludo", kind: "match" as const, id: "m9" };
    await store.upsert(null, {
      ...key,
      dueAt: new Date(Date.now() + 300).toISOString(),
      version: 1,
    });
    await store.apply(key, null, 1);
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(advanced).toHaveLength(0);
  });
});
