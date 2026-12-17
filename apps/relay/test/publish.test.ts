import { describe, expect, it } from "bun:test";
import {
  createNonceCache,
  RELAY_PUBLISH_PATH,
  type ServerFrame,
  signatureHeaders,
  signRequest,
} from "@repo/match-core";
import { createRelayApp } from "../src/app";
import { silentLogger } from "../src/log";
import { MAX_PUBLISH_BYTES } from "../src/publish";
import { RoomRegistry } from "../src/rooms";

const SECRET = "relay-hmac-secret-0123456789abcdef0123";
const NOW = Date.parse("2026-12-16T12:00:00Z");

function setup() {
  const rooms = new RoomRegistry();
  const app = createRelayApp({
    rooms,
    hmacSecret: SECRET,
    nonces: createNonceCache(),
    probe: { pingDatabase: async () => {}, isLeader: () => true },
    version: "test",
    log: silentLogger,
    now: () => NOW,
  });
  const frames: ServerFrame[] = [];
  rooms.join(
    "ludo:m1",
    {
      id: "c",
      seat: 0,
      send: (f) => frames.push(f),
      sendRaw: (j) => frames.push(JSON.parse(j) as ServerFrame),
    },
    0,
  );
  return { app, rooms, frames };
}

async function signed(
  body: string,
  options: { nowMs?: number; secret?: string; nonce?: string } = {},
) {
  const signature = await signRequest(options.secret ?? SECRET, body, {
    nowMs: options.nowMs ?? NOW,
    ...(options.nonce ? { nonce: options.nonce } : {}),
  });
  return new Request(`http://relay.test${RELAY_PUBLISH_PATH}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...signatureHeaders(signature) },
    body,
  });
}

const goodBody = JSON.stringify({ gameId: "ludo", matchId: "m1", payload: { n: 1 } });

describe("POST /v1/publish", () => {
  it("fans a signed frame out to the room", async () => {
    const { app, frames } = setup();
    const response = await app.fetch(await signed(goodBody));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, seq: 1, delivered: 1 });
    expect(frames.at(-1)).toEqual({ type: "event", seq: 1, payload: { n: 1 } });
  });

  it("rejects an unsigned request", async () => {
    const { app, frames } = setup();
    const response = await app.fetch(
      new Request(`http://relay.test${RELAY_PUBLISH_PATH}`, { method: "POST", body: goodBody }),
    );
    expect(response.status).toBe(401);
    expect(frames.filter((f) => f.type === "event")).toHaveLength(0);
  });

  it("rejects a wrong secret, a tampered body and a stale timestamp", async () => {
    const { app } = setup();
    expect((await app.fetch(await signed(goodBody, { secret: `${SECRET}x` }))).status).toBe(401);
    const forged = await signed(goodBody);
    const tampered = new Request(forged.url, {
      method: "POST",
      headers: forged.headers,
      body: goodBody.replace("m1", "m2"),
    });
    expect((await app.fetch(tampered)).status).toBe(401);
    expect((await app.fetch(await signed(goodBody, { nowMs: NOW - 120_000 }))).status).toBe(401);
  });

  it("rejects a replayed request", async () => {
    const { app } = setup();
    const nonce = "0123456789abcdef0123456789abcdef";
    expect((await app.fetch(await signed(goodBody, { nonce }))).status).toBe(200);
    const replay = await app.fetch(await signed(goodBody, { nonce }));
    expect(replay.status).toBe(401);
    expect(((await replay.json()) as { reason: string }).reason).toBe("replay");
  });

  it("rejects a signed but malformed body", async () => {
    const { app } = setup();
    for (const body of [
      "nope",
      "{}",
      JSON.stringify({ gameId: "a:b", matchId: "m", payload: 1 }),
    ]) {
      expect((await app.fetch(await signed(body))).status).toBe(400);
    }
  });

  it("rejects an oversized body", async () => {
    const { app } = setup();
    const body = JSON.stringify({
      gameId: "ludo",
      matchId: "m1",
      payload: "x".repeat(MAX_PUBLISH_BYTES),
    });
    expect((await app.fetch(await signed(body))).status).toBe(413);
  });
});

describe("health", () => {
  it("answers /healthz and /readyz", async () => {
    const { app } = setup();
    expect((await app.fetch(new Request("http://relay.test/healthz"))).status).toBe(200);
    const ready = await app.fetch(new Request("http://relay.test/readyz"));
    expect(await ready.json()).toEqual({ ok: true, database: true, leader: true, version: "test" });
  });

  it("answers 503 on /readyz when the database is down", async () => {
    const app = createRelayApp({
      rooms: new RoomRegistry(),
      hmacSecret: SECRET,
      nonces: createNonceCache(),
      probe: {
        pingDatabase: async () => {
          throw new Error("down");
        },
        isLeader: () => false,
      },
      version: "test",
      log: silentLogger,
    });
    const response = await app.fetch(new Request("http://relay.test/readyz"));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      ok: false,
      database: false,
      leader: false,
      version: "test",
    });
  });

  it("answers 404 for unknown paths", async () => {
    const { app } = setup();
    expect((await app.fetch(new Request("http://relay.test/nope"))).status).toBe(404);
  });
});
