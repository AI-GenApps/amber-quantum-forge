import { describe, expect, it } from "bun:test";
import { RELAY_SUBPROTOCOL, type RelayTokenClaims, signRelayToken } from "@repo/match-core";
import { silentLogger } from "../src/log";
import { RoomRegistry } from "../src/rooms";
import {
  authenticateUpgrade,
  CLOSE_POLICY_VIOLATION,
  CLOSE_TOO_BIG,
  CLOSE_TRY_AGAIN_LATER,
  Connection,
  MAX_BUFFERED_BYTES,
  MAX_CLIENT_FRAME_BYTES,
} from "../src/ws";

const SECRET = "relay-token-secret-0123456789abcdef";
const NOW = Date.parse("2026-12-16T12:00:00Z");

class FakeSocket {
  sent: unknown[] = [];
  closed: { code: number; reason: string } | null = null;
  buffered = 0;
  send(data: string): number {
    this.sent.push(JSON.parse(data));
    return data.length;
  }
  close(code: number, reason: string): void {
    this.closed = { code, reason };
  }
  getBufferedAmount(): number {
    return this.buffered;
  }
}

function connect(
  options: {
    rooms?: RoomRegistry;
    claims?: Partial<RelayTokenClaims>;
    maxSocketsPerRoom?: number;
    now?: () => number;
  } = {},
) {
  const socket = new FakeSocket();
  const rooms = options.rooms ?? new RoomRegistry();
  const connection = new Connection({
    id: "c1",
    claims: { sub: "seat_a", gameId: "ludo", matchId: "m1", seat: 0, ...options.claims },
    socket,
    rooms,
    log: silentLogger,
    maxSocketsPerRoom: options.maxSocketsPerRoom ?? 16,
    now: options.now ?? (() => NOW),
  });
  return { socket, rooms, connection };
}

describe("authenticateUpgrade", () => {
  const claims = { sub: "seat_a", gameId: "ludo", matchId: "m1", seat: 1 };

  it("accepts match.v1 with a valid bearer token", async () => {
    const token = await signRelayToken(SECRET, claims, { nowMs: NOW });
    const result = await authenticateUpgrade(`${RELAY_SUBPROTOCOL}, bearer.${token}`, SECRET, NOW);
    expect(result).toEqual({ ok: true, claims });
  });

  it("rejects a missing sub-protocol, a missing token and a duplicated token", async () => {
    const token = await signRelayToken(SECRET, claims, { nowMs: NOW });
    for (const header of [null, "", `bearer.${token}`, RELAY_SUBPROTOCOL]) {
      expect(await authenticateUpgrade(header, SECRET, NOW)).toEqual({
        ok: false,
        status: 400,
        reason: "missing_subprotocol",
      });
    }
    const twice = `${RELAY_SUBPROTOCOL}, bearer.${token}, bearer.${token}`;
    expect((await authenticateUpgrade(twice, SECRET, NOW)).ok).toBe(false);
  });

  it("rejects a bad signature and an expired token", async () => {
    const forged = await signRelayToken("another-secret-another-secret-123456", claims, {
      nowMs: NOW,
    });
    expect(
      await authenticateUpgrade(`${RELAY_SUBPROTOCOL}, bearer.${forged}`, SECRET, NOW),
    ).toEqual({
      ok: false,
      status: 401,
      reason: "bad_signature",
    });
    const old = await signRelayToken(SECRET, claims, { nowMs: NOW - 11 * 60_000 });
    expect(await authenticateUpgrade(`${RELAY_SUBPROTOCOL}, bearer.${old}`, SECRET, NOW)).toEqual({
      ok: false,
      status: 401,
      reason: "expired",
    });
  });
});

describe("Connection", () => {
  it("joins the room named by its token and answers hello then presence", () => {
    const { socket, connection } = connect();
    connection.onMessage(JSON.stringify({ type: "join", lastSeq: 0 }));
    expect(socket.sent).toEqual([
      { type: "hello", protocol: 1, room: "ludo:m1", seq: 0 },
      { type: "presence", seats: [0] },
    ]);
  });

  it("delivers a published frame after join and stops after close", () => {
    const { socket, rooms, connection } = connect();
    connection.onMessage(JSON.stringify({ type: "join", lastSeq: 0 }));
    rooms.publish("ludo", "m1", { hello: "world" });
    expect(socket.sent.at(-1)).toEqual({ type: "event", seq: 1, payload: { hello: "world" } });
    connection.onClosed();
    const before = socket.sent.length;
    rooms.publish("ludo", "m1", "later");
    expect(socket.sent).toHaveLength(before);
    expect(rooms.size("ludo:m1")).toBe(0);
  });

  it("answers ping with pong, also before join", () => {
    const { socket, connection } = connect();
    connection.onMessage(JSON.stringify({ type: "ping" }));
    expect(socket.sent).toEqual([{ type: "pong" }]);
  });

  it("reports malformed and unknown frames without closing", () => {
    const { socket, connection } = connect();
    for (const text of ["not json", "[]", '{"type":"nope"}', '{"type":"join","lastSeq":-1}']) {
      connection.onMessage(text);
    }
    expect(socket.sent.map((f) => (f as { code: string }).code)).toEqual([
      "bad_frame",
      "bad_frame",
      "bad_frame",
      "bad_frame",
    ]);
    expect(socket.closed).toBeNull();
  });

  it("refuses a second join", () => {
    const { socket, connection } = connect();
    connection.onMessage(JSON.stringify({ type: "join", lastSeq: 0 }));
    connection.onMessage(JSON.stringify({ type: "join", lastSeq: 0 }));
    expect((socket.sent.at(-1) as { code: string }).code).toBe("already_joined");
  });

  it("closes on an oversized frame and on a binary frame", () => {
    const big = connect();
    big.connection.onMessage("x".repeat(MAX_CLIENT_FRAME_BYTES + 1));
    expect(big.socket.closed?.code).toBe(CLOSE_TOO_BIG);
    const multibyte = connect();
    multibyte.connection.onMessage("é".repeat(MAX_CLIENT_FRAME_BYTES));
    expect(multibyte.socket.closed?.code).toBe(CLOSE_TOO_BIG);
    const binary = connect();
    binary.connection.onMessage(new Uint8Array([1, 2, 3]));
    expect(binary.socket.closed?.code).toBe(1003);
  });

  it("closes a socket that sends more than 20 frames a second, and refills over time", () => {
    let now = NOW;
    const { socket, connection } = connect({ now: () => now });
    for (let i = 0; i < 20; i++) connection.onMessage(JSON.stringify({ type: "ping" }));
    expect(socket.closed).toBeNull();
    now += 500;
    for (let i = 0; i < 10; i++) connection.onMessage(JSON.stringify({ type: "ping" }));
    expect(socket.closed).toBeNull();
    connection.onMessage(JSON.stringify({ type: "ping" }));
    expect(socket.closed?.code).toBe(CLOSE_POLICY_VIOLATION);
    expect((socket.sent.at(-1) as { code: string }).code).toBe("rate_limited");
  });

  it("refuses a join into a full room", () => {
    const rooms = new RoomRegistry();
    const first = connect({ rooms, maxSocketsPerRoom: 1 });
    first.connection.onMessage(JSON.stringify({ type: "join", lastSeq: 0 }));
    const second = connect({ rooms, maxSocketsPerRoom: 1, claims: { seat: 1 } });
    second.connection.onMessage(JSON.stringify({ type: "join", lastSeq: 0 }));
    expect((second.socket.sent.at(-1) as { code: string }).code).toBe("room_full");
    expect(second.socket.closed?.code).toBe(CLOSE_TRY_AGAIN_LATER);
  });

  it("closes a slow consumer instead of buffering without bound", () => {
    const { socket, rooms, connection } = connect();
    connection.onMessage(JSON.stringify({ type: "join", lastSeq: 0 }));
    socket.buffered = MAX_BUFFERED_BYTES + 1;
    rooms.publish("ludo", "m1", "x");
    expect(socket.closed?.reason).toBe("slow_consumer");
    expect(rooms.size("ludo:m1")).toBe(0);
  });
});
