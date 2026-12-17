import { createMemoryAdapter } from "@web-games/kit";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REFRESH_MARGIN_MS, RELAY_TOKEN_TTL_MS } from "../../src/online/net/relay-grant";
import type { OnlineSession } from "../../src/online/session-types";
import { type FakeSocket, wireMatch } from "./helpers";
import { createWorld, RELAY_URL, type World } from "./world";

let nowMs = 1_000;
let sessions: OnlineSession[] = [];

const open = (configure: (world: World) => void = () => undefined) => {
  const world = createWorld(createMemoryAdapter(), () => nowMs);
  world.relay.on = true;
  configure(world);
  const session = world.online.openSession("match-1");
  sessions.push(session);
  const relaySockets = (): FakeSocket[] => world.sockets.filter((s) => s.url === RELAY_URL);
  const legacySockets = (): FakeSocket[] =>
    world.sockets.filter((s) => s.url.startsWith("wss://api.test/api/chess/ws"));
  const matchReads = (): number =>
    world.requests.filter((r) => r === "GET /api/games/chess/matches/match-1").length;
  return { world, session, relaySockets, legacySockets, matchReads };
};

const hello = (seq: number) => ({ type: "hello", protocol: 1, room: "chess:match-1", seq });
const send = (socket: FakeSocket, frame: Record<string, unknown>): void =>
  socket.onmessage?.({ data: JSON.stringify(frame) });
const event = (seq: number, type: string, payload: Record<string, unknown>) => ({
  t: "event",
  matchId: "match-1",
  seq,
  type,
  actorUid: null,
  clientId: null,
  payload,
  createdAt: "2026-12-17T12:00:05.000Z",
});
const relayEvents = (seq: number, ...events: unknown[]) => ({
  type: "event",
  seq,
  payload: { events },
});
const movePayload = (uci: string, color: "white" | "black", ply: number) => ({
  uci,
  san: uci,
  color,
  ply,
  fen: "f",
  whiteMs: 290_000,
  blackMs: 300_000,
});

/** Advances both clocks and lets the fetch and socket promises settle. */
const tick = async (ms: number): Promise<void> => {
  nowMs += ms;
  await vi.advanceTimersByTimeAsync(ms);
};

describe("chess on the relay", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    nowMs = 1_000;
    sessions = [];
  });
  afterEach(() => {
    for (const session of sessions) session.stop();
    vi.useRealTimers();
  });

  it("connects to the relay with a token, loads the snapshot over HTTP and applies relayed events", async () => {
    const t = open();
    t.session.start();
    await tick(0);
    await vi.waitFor(() => expect(t.relaySockets()).toHaveLength(1));
    const socket = t.relaySockets()[0] as FakeSocket;
    expect(socket.protocols).toEqual(["match.v1", "bearer.relay-token-1"]);
    expect(t.legacySockets()).toHaveLength(0);
    socket.open();
    expect(socket.sent[0]).toEqual({ type: "join", lastSeq: 0 });
    send(socket, hello(500));
    await vi.waitFor(() => expect(t.session.state.get().match).not.toBeNull());
    expect(t.session.state.get().link).toBe("live");
    // The first join and the session's own start both read the snapshot.
    expect(t.matchReads()).toBeGreaterThanOrEqual(1);

    send(socket, relayEvents(501, event(2, "move", movePayload("e2e4", "white", 1))));
    expect(t.session.state.get().match?.moves).toEqual(["e2e4"]);
    expect(t.session.state.get().match?.turn).toBe("black");
  });

  it("moves go over HTTP and the echo is matched by colour, ply and uci (no clientId, no actor)", async () => {
    const t = open();
    t.session.start();
    await vi.waitFor(() => expect(t.relaySockets()).toHaveLength(1));
    const socket = t.relaySockets()[0] as FakeSocket;
    socket.open();
    send(socket, hello(500));
    await vi.waitFor(() => expect(t.session.state.get().match).not.toBeNull());

    expect(t.session.play("e2e4")).toBe(true);
    expect(t.session.state.get().pending).toMatchObject({ uci: "e2e4", ply: 0 });
    await vi.waitFor(() =>
      expect(t.world.requests).toContain("POST /api/games/chess/matches/match-1/move"),
    );
    // The socket only listens: nothing but the join was sent on it.
    expect(socket.sent).toEqual([{ type: "join", lastSeq: 0 }]);

    send(socket, relayEvents(501, event(2, "move", movePayload("e2e4", "white", 1))));
    expect(t.session.state.get().pending).toBeNull();
    expect(t.session.state.get().match?.moves).toEqual(["e2e4"]);
  });

  it("applies a relayed frame only when its game sequence is newer than the client's", async () => {
    const t = open();
    t.session.start();
    await vi.waitFor(() => expect(t.relaySockets()).toHaveLength(1));
    const socket = t.relaySockets()[0] as FakeSocket;
    socket.open();
    send(socket, hello(500));
    await vi.waitFor(() => expect(t.session.state.get().match).not.toBeNull());
    send(socket, relayEvents(501, event(2, "move", movePayload("e2e4", "white", 1))));
    // The relay delivered the commit that carried seq 2 after one that carried seq 3 is possible;
    // a late frame with an old game seq changes nothing, whatever its relay seq.
    send(socket, relayEvents(502, event(2, "move", movePayload("d2d4", "white", 1))));
    expect(t.session.state.get().match?.moves).toEqual(["e2e4"]);
    expect(t.session.state.get().match?.seq).toBe(2);
  });

  it("reads the snapshot again when a relayed event skips ahead", async () => {
    const t = open();
    t.session.start();
    await vi.waitFor(() => expect(t.relaySockets()).toHaveLength(1));
    const socket = t.relaySockets()[0] as FakeSocket;
    socket.open();
    send(socket, hello(500));
    await vi.waitFor(() => expect(t.session.state.get().match).not.toBeNull());
    const before = t.matchReads();
    send(socket, relayEvents(501, event(4, "move", movePayload("g1f3", "white", 3))));
    await vi.waitFor(() => expect(t.matchReads()).toBeGreaterThan(before));
  });

  it("loads the HTTP snapshot again on resync_required", async () => {
    const t = open();
    t.session.start();
    await vi.waitFor(() => expect(t.relaySockets()).toHaveLength(1));
    const socket = t.relaySockets()[0] as FakeSocket;
    socket.open();
    send(socket, hello(500));
    await vi.waitFor(() => expect(t.session.state.get().match).not.toBeNull());
    await tick(0);
    const before = t.matchReads();
    t.world.match = wireMatch({ seq: 9, moves: ["e2e4"], turn: "black" });
    send(socket, { type: "resync_required", seq: 700 });
    await vi.waitFor(() => expect(t.session.state.get().match?.seq).toBe(9));
    expect(t.matchReads()).toBeGreaterThan(before);
  });

  it("reconnects after a drop, resuming from the last relay seq, with the cached token", async () => {
    const t = open();
    t.session.start();
    await vi.waitFor(() => expect(t.relaySockets()).toHaveLength(1));
    const first = t.relaySockets()[0] as FakeSocket;
    first.open();
    send(first, hello(500));
    await vi.waitFor(() => expect(t.session.state.get().match).not.toBeNull());
    send(first, relayEvents(501, event(2, "move", movePayload("e2e4", "white", 1))));
    first.drop(1012);
    expect(t.session.state.get().link).toBe("reconnecting");
    await tick(1500);
    await vi.waitFor(() => expect(t.relaySockets()).toHaveLength(2));
    const second = t.relaySockets()[1] as FakeSocket;
    second.open();
    expect(second.sent[0]).toEqual({ type: "join", lastSeq: 501 });
    expect(second.protocols).toEqual(["match.v1", "bearer.relay-token-1"]);
    expect(t.world.relay.issued).toBe(1);
    send(second, hello(502));
    send(second, relayEvents(502, event(3, "move", movePayload("e7e5", "black", 2))));
    expect(t.session.state.get().match?.moves).toEqual(["e2e4", "e7e5"]);
    expect(t.session.state.get().link).toBe("live");
  });

  it("fetches a new relay token when the old one is about to expire", async () => {
    const t = open();
    t.session.start();
    await vi.waitFor(() => expect(t.relaySockets()).toHaveLength(1));
    const first = t.relaySockets()[0] as FakeSocket;
    first.open();
    send(first, hello(500));
    await vi.waitFor(() => expect(t.session.state.get().match).not.toBeNull());
    // The socket stays up for most of the token's life, then the relay recycles it.
    await tick(RELAY_TOKEN_TTL_MS - REFRESH_MARGIN_MS);
    first.drop(1012);
    await tick(1500);
    await vi.waitFor(() => expect(t.relaySockets()).toHaveLength(2));
    expect(t.world.relay.issued).toBe(2);
    expect(t.relaySockets()[1]?.protocols).toEqual(["match.v1", "bearer.relay-token-2"]);
  });
});

describe("transport selection", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    nowMs = 1_000;
    sessions = [];
  });
  afterEach(() => {
    for (const session of sessions) session.stop();
    vi.useRealTimers();
  });

  it("uses the Vercel socket while the flag is off", async () => {
    const t = open((world) => {
      world.relay.on = false;
    });
    t.session.start();
    await vi.waitFor(() => expect(t.legacySockets()).toHaveLength(1));
    expect(t.relaySockets()).toHaveLength(0);
    expect(t.world.relay.issued).toBe(0);
    expect(t.legacySockets()[0]?.protocols).toEqual([
      "chess.v1",
      expect.stringMatching(/^bearer\./),
    ]);
  });

  it("uses the Vercel socket when the server will not issue a relay token", async () => {
    const t = open((world) => {
      world.relay.tokenStatus = 503;
    });
    t.session.start();
    await vi.waitFor(() => expect(t.legacySockets()).toHaveLength(1));
    expect(t.relaySockets()).toHaveLength(0);
  });

  it("falls from a relay that never joins to the Vercel socket, and from that to polling", async () => {
    const t = open();
    t.session.start();
    // Three relay sockets that never complete a join (backoff 1 s, 2 s between them).
    for (let attempt = 1; attempt <= 3; attempt++) {
      await vi.waitFor(() => expect(t.relaySockets()).toHaveLength(attempt));
      (t.relaySockets()[attempt - 1] as FakeSocket).drop(1006);
      await tick(attempt * 1000 + 300);
    }
    await vi.waitFor(() => expect(t.legacySockets()).toHaveLength(1));
    expect(t.relaySockets()).toHaveLength(3);
    // The Vercel socket in turn fails three times and polling takes over.
    for (let attempt = 1; attempt <= 3; attempt++) {
      await vi.waitFor(() => expect(t.legacySockets()).toHaveLength(attempt));
      (t.legacySockets()[attempt - 1] as FakeSocket).drop(1006);
      await tick(attempt * 1000 + 100);
    }
    await vi.waitFor(() => expect(t.session.state.get().link).toBe("polling"));
    const reads = t.matchReads();
    await tick(3100);
    expect(t.matchReads()).toBeGreaterThan(reads);
  });

  it("keeps the same screen states on either transport", async () => {
    const t = open();
    t.session.start();
    expect(t.session.state.get().link).toBe("connecting");
    await vi.waitFor(() => expect(t.relaySockets()).toHaveLength(1));
    const socket = t.relaySockets()[0] as FakeSocket;
    socket.open();
    send(socket, hello(500));
    expect(t.session.state.get().link).toBe("live");
    socket.drop(1006);
    expect(t.session.state.get().link).toBe("reconnecting");
  });
});
