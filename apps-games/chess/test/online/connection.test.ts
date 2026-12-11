import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  backoffDelay,
  type ConnectionStatus,
  createMatchConnection,
  FAILS_BEFORE_POLLING,
  PING_EVERY_MS,
  PONG_TIMEOUT_MS,
} from "../../src/online/net/connection";
import type { ServerFrame } from "../../src/online/wire";
import { settle, snapshotFrame, socketFactory, wireMatch } from "./helpers";

const setup = (lastSeq: number | null = null) => {
  const sockets = socketFactory();
  const statuses: ConnectionStatus[] = [];
  const frames: ServerFrame[] = [];
  const fatal: number[] = [];
  const connection = createMatchConnection({
    url: "ws://api.test/api/chess/ws",
    token: async () => "tok",
    factory: sockets.factory,
    matchId: "match-1",
    lastSeq: () => lastSeq,
    onFrame: (frame) => frames.push(frame),
    onStatus: (status) => statuses.push(status),
    onFatal: (code) => fatal.push(code),
  });
  return { ...sockets, connection, statuses, frames, fatal };
};

describe("match connection", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("backs off 1 s doubling to a 30 s cap", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 10].map(backoffDelay)).toEqual([
      1000, 2000, 4000, 8000, 16000, 30000, 30000, 30000,
    ]);
  });

  it("joins with the token in a sub-protocol and the last seen seq", async () => {
    const t = setup(7);
    t.connection.start();
    await settle();
    const socket = t.last();
    expect(socket.url).toBe("ws://api.test/api/chess/ws");
    expect(socket.protocols).toEqual(["chess.v1", "bearer.tok"]);
    socket.open();
    expect(socket.sent[0]).toEqual({ v: 1, t: "join", matchId: "match-1", lastSeq: 7 });
    socket.receive(snapshotFrame(wireMatch()));
    expect(t.statuses).toEqual(["connecting", "live"]);
    expect(t.frames[0]?.t).toBe("snapshot");
  });

  it("reconnects after a drop with backoff and rejoins", async () => {
    const t = setup(3);
    t.connection.start();
    await settle();
    t.last().open();
    t.last().receive(snapshotFrame(wireMatch()));
    t.last().drop(1006);
    expect(t.connection.status()).toBe("reconnecting");
    expect(t.sockets).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(999);
    expect(t.sockets).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(2);
    expect(t.sockets).toHaveLength(2);
    t.last().open();
    expect(t.last().sent[0]).toMatchObject({ t: "join", lastSeq: 3 });
  });

  it("doubles the wait while attempts keep failing and falls back to polling", async () => {
    const t = setup();
    t.connection.start();
    await settle();
    const waits: number[] = [];
    for (let attempt = 1; attempt <= 5; attempt++) {
      const before = t.sockets.length;
      t.last().drop(1006);
      const wait = backoffDelay(attempt);
      waits.push(wait);
      await vi.advanceTimersByTimeAsync(wait - 1);
      expect(t.sockets).toHaveLength(before);
      await vi.advanceTimersByTimeAsync(2);
      expect(t.sockets).toHaveLength(before + 1);
    }
    expect(waits).toEqual([1000, 2000, 4000, 8000, 16000]);
    expect(t.statuses).toContain("polling");
    expect(FAILS_BEFORE_POLLING).toBe(3);
  });

  it("tries the token in the URL after a handshake that never completed", async () => {
    const t = setup();
    t.connection.start();
    await settle();
    t.last().drop(1006);
    await vi.advanceTimersByTimeAsync(1100);
    expect(t.last().url).toBe("ws://api.test/api/chess/ws?token=tok");
    expect(t.last().protocols).toEqual(["chess.v1"]);
  });

  it("reconnects at once after a server recycle (4000)", async () => {
    const t = setup();
    t.connection.start();
    await settle();
    t.last().open();
    t.last().receive(snapshotFrame(wireMatch()));
    t.last().drop(4000);
    await vi.advanceTimersByTimeAsync(1);
    expect(t.sockets).toHaveLength(2);
  });

  it("stops for good on a refusal (not a player)", async () => {
    const t = setup();
    t.connection.start();
    await settle();
    t.last().open();
    t.last().drop(4403);
    expect(t.connection.status()).toBe("closed");
    expect(t.fatal).toEqual([4403]);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(t.sockets).toHaveLength(1);
  });

  it("drops a link that stops answering pings", async () => {
    const t = setup();
    t.connection.start();
    await settle();
    t.last().open();
    t.last().receive(snapshotFrame(wireMatch()));
    await vi.advanceTimersByTimeAsync(PING_EVERY_MS);
    expect(t.last().sent.at(-1)).toMatchObject({ t: "ping" });
    await vi.advanceTimersByTimeAsync(PONG_TIMEOUT_MS + 1);
    expect(t.connection.status()).toBe("reconnecting");
  });

  it("does not send while the socket is closed", async () => {
    const t = setup();
    expect(t.connection.send({ t: "resign" })).toBe(false);
    t.connection.start();
    await settle();
    expect(t.connection.send({ t: "resign" })).toBe(false);
    t.last().open();
    expect(t.connection.send({ t: "resign" })).toBe(true);
    t.connection.stop();
    expect(t.connection.status()).toBe("closed");
  });
});
