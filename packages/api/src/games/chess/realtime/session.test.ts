import { afterEach, describe, expect, it, vi } from "vitest";
import type { ChessMatchEvent } from "../contracts";
import { InProcessBus } from "./bus";
import { FakeRedisServer } from "./fake-redis";
import { RedisFanoutBus } from "./redis-bus";
import {
  createInstance,
  type FakeSocket,
  moveFrame,
  newStore,
  sleep,
  startMatch,
  type TestInstance,
} from "./test-support";

const redisBus = (server: FakeRedisServer, id: string) =>
  new RedisFanoutBus({
    instanceId: id,
    command: server.connect(),
    blocking: server.connect(),
    blockMs: 100,
  });

const eventSeqs = (socket: FakeSocket) => socket.of("event").map((frame) => frame.seq);

async function join(instance: TestInstance, uid: string, matchId: string, lastSeq?: number) {
  const client = instance.connect(uid);
  client.socket.receive({
    t: "join",
    matchId,
    ...(lastSeq === undefined ? {} : { lastSeq }),
    ref: "j",
  });
  await client.socket.waitFor((frames) => frames.some((f) => f.t === "ack" && f.ref === "j"));
  return client;
}

describe("socket session on one instance", () => {
  it("joins with a snapshot, a clock and presence, and plays a move that reaches both sides", async () => {
    const instance = createInstance({ store: newStore(), bus: new InProcessBus("a") });
    const matchId = await startMatch(instance.service, "alice", "bob");
    const alice = await join(instance, "alice", matchId);
    const bob = await join(instance, "bob", matchId);

    expect(alice.socket.of("snapshot")[0]).toMatchObject({
      seq: 1,
      fanout: "local",
      match: { id: matchId, yourColor: "white" },
    });
    // Neither seat's uid reaches a client (a co-player's Firebase uid, or a bot seat's opaque one).
    expect(JSON.stringify(alice.socket.of("snapshot")[0])).not.toMatch(/"uid"|alice|bob/);
    expect(alice.socket.of("clock")[0]).toMatchObject({
      whiteMs: 300_000,
      turn: "white",
      running: false,
    });
    await alice.socket.waitFor((frames) =>
      frames.some((f) => f.t === "presence" && f.white && f.black),
    );

    alice.socket.receive({ ...moveFrame("e2e4", 1), ref: "m1" });
    await bob.socket.waitFor((frames) => frames.some((f) => f.t === "event" && f.seq === 2));
    await alice.socket.waitFor((frames) => frames.some((f) => f.t === "ack" && f.ref === "m1"));

    const moveEvent = bob.socket.of("event").find((f) => f.seq === 2);
    expect(moveEvent).toMatchObject({
      type: "move",
      payload: { uci: "e2e4", san: "e4", color: "white" },
    });
    // A clock frame follows the event batch and flips the turn.
    const lastClock = bob.socket.of("clock").at(-1);
    expect(lastClock).toMatchObject({ turn: "black", running: false });
    expect(eventSeqs(alice.socket)).toEqual([2]);
    // Neither seat learns the other's uid, and a human move carries no `clientId` tell.
    expect(moveEvent).toMatchObject({ actorUid: null, clientId: null });
    expect(JSON.stringify(bob.socket.of("event"))).not.toMatch(/"alice"|"bob"/);
  });

  it("answers errors with the shared codes and the current match on a stale seq", async () => {
    const instance = createInstance({ store: newStore(), bus: new InProcessBus("a") });
    const matchId = await startMatch(instance.service, "alice", "bob");
    const alice = await join(instance, "alice", matchId);
    const bob = await join(instance, "bob", matchId);

    alice.socket.receive({ ...moveFrame("e2e5", 1), ref: "bad" });
    await alice.socket.waitFor((f) => f.some((x) => x.t === "error" && x.ref === "bad"));
    expect(alice.socket.of("error")[0]).toMatchObject({ code: "chess_illegal_move", status: 400 });

    alice.socket.receive({ ...moveFrame("e2e4", 0), ref: "stale" });
    await alice.socket.waitFor((f) => f.some((x) => x.t === "error" && x.ref === "stale"));
    expect(alice.socket.of("error")[1]).toMatchObject({
      code: "chess_stale_seq",
      match: { seq: 1 },
    });
    expect(JSON.stringify(alice.socket.of("error")[1])).not.toMatch(/"uid"|alice|bob/);

    bob.socket.receive({ ...moveFrame("e7e5", 1), ref: "turn" });
    await bob.socket.waitFor((f) => f.some((x) => x.t === "error" && x.ref === "turn"));
    expect(bob.socket.of("error")[0]).toMatchObject({ code: "chess_not_your_turn" });

    alice.socket.receive({ ...moveFrame("e2e4", 1), ref: "ok" });
    await bob.socket.waitFor((f) => f.some((x) => x.t === "event" && x.seq === 2));
    const { clientMoveId } = moveFrame("d2d4", 2);
    bob.socket.receive({ t: "move", clientMoveId, uci: "e7e5", expectedSeq: 2, ref: "b1" });
    await bob.socket.waitFor((f) => f.some((x) => x.t === "ack" && x.ref === "b1"));
    // Re-sending the same clientMoveId is idempotent and acknowledged as a duplicate.
    bob.socket.receive({ t: "move", clientMoveId, uci: "e7e5", expectedSeq: 2, ref: "b2" });
    await bob.socket.waitFor((f) => f.some((x) => x.t === "ack" && x.ref === "b2"));
    expect(bob.socket.of("ack").find((a) => a.ref === "b2")).toMatchObject({ duplicate: true });
  });

  it("rejects non-participants, frames before join and malformed frames", async () => {
    const instance = createInstance({ store: newStore(), bus: new InProcessBus("a") });
    const matchId = await startMatch(instance.service, "alice", "bob");

    const stranger = instance.connect("mallory");
    stranger.socket.receive({ t: "join", matchId });
    await stranger.session.closed;
    expect(stranger.socket.of("error")[0]).toMatchObject({
      code: "chess_not_a_player",
      status: 403,
    });
    expect(stranger.socket.closeCode).toBe(4403);
    expect(stranger.socket.of("snapshot")).toHaveLength(0);

    const early = instance.connect("alice");
    early.socket.receive({ ...moveFrame("e2e4", 1), ref: "x" });
    await early.socket.waitForFrame("error");
    expect(early.socket.of("error")[0]).toMatchObject({ code: "chess_join_required", ref: "x" });

    const ghost = instance.connect("alice");
    ghost.socket.receive({ t: "join", matchId: "no-such-match" });
    await ghost.session.closed;
    expect(ghost.socket.closeCode).toBe(4404);

    const garbage = instance.connect("alice");
    garbage.socket.receiveRaw("{not json");
    await garbage.session.closed;
    expect(garbage.socket.of("error")[0]).toMatchObject({ code: "chess_bad_frame" });
    expect(garbage.socket.closeCode).toBe(4400);
  });

  it("handles draw, chat, resign and rematch frames through the same service", async () => {
    const instance = createInstance({ store: newStore(), bus: new InProcessBus("a") });
    const matchId = await startMatch(instance.service, "alice", "bob");
    const alice = await join(instance, "alice", matchId);
    const bob = await join(instance, "bob", matchId);

    alice.socket.receive({ t: "chat", phraseId: "good_luck", ref: "c" });
    await bob.socket.waitFor((f) => f.some((x) => x.t === "event" && x.type === "chat"));
    expect(bob.socket.of("event").at(-1)?.payload).toMatchObject({
      phrase: "good_luck",
      by: "white",
    });
    alice.socket.receive({ t: "chat", phraseId: "free text", ref: "c2" });
    await alice.socket.waitFor((f) => f.some((x) => x.t === "error" && x.ref === "c2"));

    alice.socket.receive({ t: "draw_offer", ref: "d" });
    await alice.socket.waitFor((f) => f.some((x) => x.t === "error" && x.ref === "d"));
    expect(alice.socket.of("error").find((e) => e.ref === "d")?.code).toBe(
      "chess_draw_not_allowed",
    );

    alice.socket.receive({ t: "resign", ref: "r" });
    await bob.socket.waitFor((f) => f.some((x) => x.t === "event" && x.type === "ended"));
    expect(bob.socket.of("event").at(-1)?.payload).toMatchObject({
      reason: "resign",
      result: "0-1",
    });
    expect(bob.socket.of("clock").at(-1)?.running).toBe(false);

    alice.socket.receive({ t: "rematch_offer", ref: "ro" });
    await bob.socket.waitFor((f) => f.some((x) => x.t === "event" && x.type === "rematch_offered"));
    bob.socket.receive({ t: "rematch_accept", ref: "ra" });
    await bob.socket.waitFor((f) => f.some((x) => x.t === "ack" && x.ref === "ra"));
    const newMatchId = bob.socket.of("ack").find((a) => a.ref === "ra")?.matchId;
    expect(newMatchId).toBeTruthy();
    expect(newMatchId).not.toBe(matchId);
    await alice.socket.waitFor((f) =>
      f.some((x) => x.t === "event" && x.type === "rematch_accepted"),
    );
    expect(alice.socket.of("event").at(-1)?.payload).toMatchObject({ matchId: newMatchId });
  });

  it("replays exactly the missed events on reconnect, then continues live", async () => {
    const instance = createInstance({ store: newStore(), bus: new InProcessBus("a") });
    const matchId = await startMatch(instance.service, "alice", "bob");
    const alice = await join(instance, "alice", matchId);
    const bob = await join(instance, "bob", matchId);
    alice.socket.receive(moveFrame("e2e4", 1));
    await bob.socket.waitFor((f) => f.some((x) => x.t === "event" && x.seq === 2));
    bob.socket.close();
    await sleep(10);

    // Bob misses a move and two chat events.
    bob.socket.frames.length = 0;
    await instance.service.submitMove("bob", matchId, { ...moveInput("e7e5", 2) });
    await instance.service.sendChat("alice", matchId, "nice_move");
    await instance.service.sendChat("alice", matchId, "thanks");

    const again = await join(instance, "bob", matchId, 2);
    const events = again.socket.of("event");
    expect(events.map((e) => e.seq)).toEqual([3, 4, 5]);
    expect(events.every((e) => e.replay === true)).toBe(true);
    expect(again.socket.of("snapshot")[0]?.seq).toBe(5);

    // A live event after the replay arrives once, with the next seq.
    alice.socket.receive(moveFrame("g1f3", 5));
    await again.socket.waitFor((f) => f.some((x) => x.t === "event" && x.seq === 6));
    expect(eventSeqs(again.socket)).toEqual([3, 4, 5, 6]);
    expect(again.socket.of("event").at(-1)?.replay).toBeUndefined();
  });

  it("fills a gap from Postgres when a live event arrives out of order and drops duplicates", async () => {
    const instance = createInstance({ store: newStore(), bus: new InProcessBus("a") });
    const matchId = await startMatch(instance.service, "alice", "bob");
    const bob = await join(instance, "bob", matchId);
    const published: ChessMatchEvent[] = [];
    const tap = instance.hub.deliverLocal.bind(instance.hub);
    instance.hub.deliverLocal = (id, events) => {
      published.push(...events);
      // Drop the first delivery entirely: the session only sees later ones.
      if (published.length > 1) tap(id, events);
    };
    await instance.service.submitMove("alice", matchId, moveInput("e2e4", 1));
    await instance.service.submitMove("bob", matchId, moveInput("e7e5", 2));
    await bob.socket.waitFor((f) => f.some((x) => x.t === "event" && x.seq === 3));
    // Delivering the same event again changes nothing.
    tap(matchId, published);
    await sleep(30);
    expect(eventSeqs(bob.socket)).toEqual([2, 3]);
  });
});

describe("two instances with Redis fan-out", () => {
  it("delivers moves across instances in both directions, from sockets and from the HTTP path", async () => {
    const redis = new FakeRedisServer();
    const store = newStore();
    const a = createInstance({ store, bus: redisBus(redis, "inst-a") });
    const b = createInstance({ store, bus: redisBus(redis, "inst-b") });
    const matchId = await startMatch(a.service, "alice", "bob");
    const alice = await join(a, "alice", matchId);
    const bob = await join(b, "bob", matchId);
    expect(bob.socket.of("snapshot")[0]?.fanout).toBe("redis");

    alice.socket.receive(moveFrame("e2e4", 1));
    await bob.socket.waitFor((f) => f.some((x) => x.t === "event" && x.seq === 2));
    bob.socket.receive(moveFrame("e7e5", 2));
    await alice.socket.waitFor((f) => f.some((x) => x.t === "event" && x.seq === 3));

    // The HTTP path of instance B (no socket involved) reaches A's socket.
    await b.service.submitMove("alice", matchId, moveInput("g1f3", 3));
    await alice.socket.waitFor((f) => f.some((x) => x.t === "event" && x.seq === 4));
    await bob.socket.waitFor((f) => f.some((x) => x.t === "event" && x.seq === 4));

    await sleep(50);
    expect(eventSeqs(alice.socket)).toEqual([2, 3, 4]);
    expect(eventSeqs(bob.socket)).toEqual([2, 3, 4]);
    expect(redis.log.filter((c) => c === "XREAD").length).toBeGreaterThan(0);
  });

  it("reports presence across instances, ref-counted per uid", async () => {
    const redis = new FakeRedisServer();
    const store = newStore();
    const a = createInstance({ store, bus: redisBus(redis, "inst-a") });
    const b = createInstance({ store, bus: redisBus(redis, "inst-b") });
    const matchId = await startMatch(a.service, "alice", "bob");
    const alice = await join(a, "alice", matchId);
    expect(alice.socket.of("presence").at(-1)).toMatchObject({ white: true, black: false });

    const bob1 = await join(b, "bob", matchId);
    await alice.socket.waitFor((f) => f.some((x) => x.t === "presence" && x.black));
    const bob2 = await join(b, "bob", matchId);
    bob1.socket.close();
    await sleep(80);
    // One of Bob's two sockets is still open: he stays online.
    expect(alice.socket.of("presence").at(-1)).toMatchObject({ black: true });
    bob2.socket.close();
    await alice.socket.waitFor(
      (f) => f.at(-1)?.t === "presence" && !(f.at(-1) as { black: boolean }).black,
    );
    expect(alice.socket.of("presence").at(-1)).toMatchObject({ white: true, black: false });
  });

  it("marks a silent peer offline once its heartbeat goes stale", async () => {
    const redis = new FakeRedisServer();
    const store = newStore();
    const a = createInstance({ store, bus: redisBus(redis, "inst-a") });
    const matchId = await startMatch(a.service, "alice", "bob");
    const alice = await join(a, "alice", matchId);
    // A crashed instance left a presence entry behind that nobody refreshes.
    await redis
      .connect()
      .zAdd(`presence:chess:${matchId}`, [{ member: "dead:bob", score: Date.now() }]);
    const internals = a.hub as unknown as {
      beat(): Promise<void>;
      channels: Map<string, unknown>;
      refreshPresence(channel: unknown, force: boolean): Promise<void>;
    };
    await internals.refreshPresence(internals.channels.get(matchId), true);
    expect(alice.socket.of("presence").at(-1)).toMatchObject({ white: true, black: true });

    // 31 s later this instance's heartbeat refreshed Alice only; Bob's entry is stale.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + 31_000);
    await internals.beat();
    vi.useRealTimers();
    expect(alice.socket.of("presence").at(-1)).toMatchObject({ white: true, black: false });
  });
});

describe("without Redis", () => {
  it("tails Postgres so events written by another instance still arrive", async () => {
    const store = newStore();
    const a = createInstance({ store, bus: new InProcessBus("a"), hub: { tailMs: 25 } });
    const other = createInstance({ store, bus: new InProcessBus("b") });
    const matchId = await startMatch(a.service, "alice", "bob");
    const bob = await join(a, "bob", matchId);
    expect(bob.socket.of("snapshot")[0]).toMatchObject({ fanout: "local", pollMs: 25 });
    // `other` publishes to its own (empty) hub, so only the tail can deliver this to Bob.
    await other.service.submitMove("alice", matchId, moveInput("e2e4", 1));
    await bob.socket.waitFor((f) => f.some((x) => x.t === "event" && x.seq === 2), 1_000);
  });
});

describe("server-side clock deadline", () => {
  afterEach(() => vi.useRealTimers());

  it("applies the timeout at the deadline and publishes the ended event", async () => {
    vi.useFakeTimers({
      toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"],
    });
    const store = newStore();
    const instance = createInstance({
      store,
      bus: new InProcessBus("a"),
      hub: { deadlineSlackMs: 50 },
    });
    const matchId = await startMatch(instance.service, "alice", "bob", {
      baseSeconds: 15,
      incrementSeconds: 0,
    });
    const alice = await join(instance, "alice", matchId);
    const bob = await join(instance, "bob", matchId);
    alice.socket.receive(moveFrame("e2e4", 1));
    await vi.advanceTimersByTimeAsync(1_000);
    bob.socket.receive(moveFrame("e7e5", 2));
    await vi.advanceTimersByTimeAsync(1_000);
    expect(alice.socket.of("clock").at(-1)).toMatchObject({ turn: "white", running: true });

    await vi.advanceTimersByTimeAsync(20_000);
    const ended = alice.socket.of("event").find((e) => e.type === "ended");
    expect(ended?.payload).toMatchObject({ reason: "timeout", result: "0-1" });
    expect(bob.socket.of("event").some((e) => e.type === "ended")).toBe(true);
    expect(alice.socket.of("clock").at(-1)?.running).toBe(false);
  });
});

function moveInput(uci: string, expectedSeq: number) {
  const { clientMoveId } = moveFrame(uci, expectedSeq);
  return { clientMoveId, uci, expectedSeq, thinkMs: undefined };
}
