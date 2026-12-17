import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ConnectionStatus } from "../../src/online/net/connection";
import { PING_EVERY_MS, PONG_TIMEOUT_MS } from "../../src/online/net/connection";
import {
  createRelayConnection,
  JOIN_TIMEOUT_MS,
  QUIET_RESYNC_MS,
} from "../../src/online/net/relay-connection";
import type { RelayGrants } from "../../src/online/net/relay-grant";
import type { ServerFrame } from "../../src/online/wire";
import { type FakeSocket, settle, socketFactory } from "./helpers";

const URL = "wss://relay.test/v1/ws";

const setup = (grants?: RelayGrants) => {
  const sockets = socketFactory();
  const statuses: ConnectionStatus[] = [];
  const frames: ServerFrame[] = [];
  const log = { resyncs: 0, unavailable: 0 };
  const issued: boolean[] = [];
  const source: RelayGrants = grants ?? {
    get: async (fresh) => {
      issued.push(fresh);
      return { token: `tok-${issued.length}`, url: URL };
    },
  };
  const connection = createRelayConnection({
    grants: source,
    factory: sockets.factory,
    onFrame: (frame) => frames.push(frame),
    onStatus: (status) => statuses.push(status),
    onResync: () => {
      log.resyncs += 1;
    },
    onUnavailable: () => {
      log.unavailable += 1;
    },
    random: () => 0,
  });
  return { ...sockets, connection, statuses, frames, log, issued };
};

const relay = (socket: FakeSocket, frame: Record<string, unknown>): void =>
  socket.onmessage?.({ data: JSON.stringify(frame) });

const hello = (seq: number) => ({ type: "hello", protocol: 1, room: "chess:match-1", seq });

const moveEvent = (seq: number, uci: string) => ({
  t: "event",
  matchId: "match-1",
  seq,
  type: "move",
  actorUid: null,
  clientId: null,
  payload: { uci, color: seq % 2 === 0 ? "white" : "black", ply: seq - 1 },
  createdAt: "2026-12-17T12:00:00.000Z",
});

describe("relay connection", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("joins match.v1 with the token in a bearer sub-protocol and reports live on hello", async () => {
    const t = setup();
    t.connection.start();
    await settle();
    const socket = t.last();
    expect(socket.url).toBe(URL);
    expect(socket.protocols).toEqual(["match.v1", "bearer.tok-1"]);
    socket.open();
    expect(socket.sent[0]).toEqual({ type: "join", lastSeq: 0 });
    expect(t.statuses).toEqual(["connecting"]);
    relay(socket, hello(41));
    expect(t.statuses).toEqual(["connecting", "live"]);
    // The first join loads the HTTP snapshot, because the relay holds no state.
    expect(t.log.resyncs).toBe(1);
  });

  it("never sends moves or actions itself: the session falls back to HTTP", async () => {
    const t = setup();
    t.connection.start();
    await settle();
    t.last().open();
    relay(t.last(), hello(1));
    expect(t.connection.send({ t: "move" })).toBe(false);
  });

  it("maps relay event frames to the session's event frames, one per game event", async () => {
    const t = setup();
    t.connection.start();
    await settle();
    t.last().open();
    relay(t.last(), hello(10));
    relay(t.last(), {
      type: "event",
      seq: 11,
      payload: { events: [moveEvent(2, "e2e4"), moveEvent(3, "e7e5")] },
    });
    expect(t.frames.map((frame) => (frame.t === "event" ? frame.seq : null))).toEqual([2, 3]);
    expect(t.frames[0]).toMatchObject({
      t: "event",
      type: "move",
      actorUid: null,
      clientId: null,
      payload: { uci: "e2e4" },
    });
    expect(t.frames[0]).not.toHaveProperty("replay");
  });

  it("drops a relay frame it already has and ignores payloads that are not chess events", async () => {
    const t = setup();
    t.connection.start();
    await settle();
    t.last().open();
    relay(t.last(), hello(10));
    relay(t.last(), { type: "event", seq: 11, payload: { events: [moveEvent(2, "e2e4")] } });
    relay(t.last(), { type: "event", seq: 11, payload: { events: [moveEvent(2, "e2e4")] } });
    relay(t.last(), { type: "event", seq: 12, payload: { nope: true } });
    relay(t.last(), {
      type: "event",
      seq: 13,
      payload: { events: [{ seq: 4, type: "bogus" }, "x", null] },
    });
    expect(t.frames).toHaveLength(1);
  });

  it("does not use the relay presence frame (it names only the caller's own seat)", async () => {
    const t = setup();
    t.connection.start();
    await settle();
    t.last().open();
    relay(t.last(), hello(1));
    relay(t.last(), { type: "presence", seats: [0] });
    expect(t.frames).toEqual([]);
  });

  it("resumes with the last relay seq after a drop and reads the snapshot again on the new join", async () => {
    const t = setup();
    t.connection.start();
    await settle();
    t.last().open();
    relay(t.last(), hello(10));
    relay(t.last(), { type: "event", seq: 11, payload: { events: [moveEvent(2, "e2e4")] } });
    t.last().drop(1006);
    expect(t.connection.status()).toBe("reconnecting");
    await vi.advanceTimersByTimeAsync(1000);
    await settle();
    expect(t.sockets).toHaveLength(2);
    t.last().open();
    expect(t.last().sent[0]).toEqual({ type: "join", lastSeq: 11 });
    relay(t.last(), hello(12));
    relay(t.last(), { type: "event", seq: 12, payload: { events: [moveEvent(3, "e7e5")] } });
    // The first join and the rejoin each read the snapshot: frames the API dropped in between are
    // in no relay buffer.
    expect(t.log.resyncs).toBe(2);
    expect(t.frames).toHaveLength(2);
    expect(t.connection.status()).toBe("live");
  });

  it("asks for the HTTP snapshot on resync_required and rejoins from the relay's seq", async () => {
    const t = setup();
    t.connection.start();
    await settle();
    t.last().open();
    relay(t.last(), hello(10));
    expect(t.log.resyncs).toBe(1);
    t.last().drop(1012);
    await vi.advanceTimersByTimeAsync(1000);
    await settle();
    t.last().open();
    relay(t.last(), hello(900));
    relay(t.last(), { type: "resync_required", seq: 900 });
    expect(t.log.resyncs).toBe(3); // the first join, the rejoin, and the relay's own request
    t.last().drop(1006);
    await vi.advanceTimersByTimeAsync(1000);
    await settle();
    t.last().open();
    expect(t.last().sent[0]).toEqual({ type: "join", lastSeq: 900 });
  });

  it("reads the snapshot every so often while no frame arrives, and starts over on a frame", async () => {
    const t = setup();
    t.connection.start();
    await settle();
    t.last().open();
    relay(t.last(), hello(10));
    expect(t.log.resyncs).toBe(1);
    await vi.advanceTimersByTimeAsync(QUIET_RESYNC_MS - 1000);
    expect(t.log.resyncs).toBe(1);
    // A frame restarts the quiet period.
    relay(t.last(), { type: "event", seq: 11, payload: { events: [moveEvent(2, "e2e4")] } });
    await vi.advanceTimersByTimeAsync(QUIET_RESYNC_MS - 1000);
    expect(t.log.resyncs).toBe(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(t.log.resyncs).toBe(2);
    // A dropped socket reads nothing until it has joined again.
    relay(t.last(), { type: "pong" });
    t.last().drop(1006);
    await vi.advanceTimersByTimeAsync(QUIET_RESYNC_MS - 100);
    expect(t.log.resyncs).toBe(2);
  });

  it("backs off, and hands over to the next transport after three joins that never worked", async () => {
    const t = setup();
    t.connection.start();
    await settle();
    t.last().drop(1006);
    expect(t.statuses.at(-1)).toBe("reconnecting");
    await vi.advanceTimersByTimeAsync(1000);
    await settle();
    t.last().drop(1006);
    await vi.advanceTimersByTimeAsync(2000);
    await settle();
    expect(t.sockets).toHaveLength(3);
    expect(t.log.unavailable).toBe(0);
    t.last().drop(1006);
    expect(t.log.unavailable).toBe(1);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(t.sockets).toHaveLength(3);
  });

  it("asks for a fresh token after a socket the relay turned away", async () => {
    const t = setup();
    t.connection.start();
    await settle();
    t.last().drop(1006);
    await vi.advanceTimersByTimeAsync(1000);
    await settle();
    expect(t.issued).toEqual([false, true]);
    expect(t.last().protocols).toEqual(["match.v1", "bearer.tok-2"]);
  });

  it("does not use the relay when the server gives no token", async () => {
    const t = setup({ get: async () => null });
    t.connection.start();
    await settle();
    expect(t.sockets).toHaveLength(0);
    expect(t.log.unavailable).toBe(1);
  });

  it("counts a failed token request as a failed attempt and retries", async () => {
    let calls = 0;
    const t = setup({
      get: async () => {
        calls += 1;
        if (calls === 1) throw new Error("network");
        return { token: "tok", url: URL };
      },
    });
    t.connection.start();
    await settle();
    expect(t.statuses.at(-1)).toBe("reconnecting");
    await vi.advanceTimersByTimeAsync(1000);
    await settle();
    expect(t.sockets).toHaveLength(1);
  });

  it("drops a socket that opens but never answers the join", async () => {
    const t = setup();
    t.connection.start();
    await settle();
    t.last().open();
    await vi.advanceTimersByTimeAsync(JOIN_TIMEOUT_MS);
    expect(t.connection.status()).toBe("reconnecting");
    expect(t.statuses).not.toContain("live");
  });

  it("pings, and drops a link that stops answering", async () => {
    const t = setup();
    t.connection.start();
    await settle();
    t.last().open();
    relay(t.last(), hello(1));
    await vi.advanceTimersByTimeAsync(PING_EVERY_MS);
    expect(t.last().sent.at(-1)).toEqual({ type: "ping" });
    relay(t.last(), { type: "pong" });
    await vi.advanceTimersByTimeAsync(PING_EVERY_MS);
    await vi.advanceTimersByTimeAsync(PONG_TIMEOUT_MS);
    expect(t.connection.status()).toBe("reconnecting");
  });

  it("stops for good on stop()", async () => {
    const t = setup();
    t.connection.start();
    await settle();
    t.last().open();
    relay(t.last(), hello(1));
    t.connection.stop();
    expect(t.connection.status()).toBe("closed");
    await vi.advanceTimersByTimeAsync(60_000);
    expect(t.sockets).toHaveLength(1);
  });
});
