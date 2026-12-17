import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REFRESH_MARGIN_MS, RELAY_TOKEN_TTL_MS } from "../../src/online/net/relay-grant";
import { type FakeSocket, wireMatch } from "./helpers";
import {
  event,
  hello,
  movePayload,
  open,
  relayEvents,
  resetHarness,
  send,
  stopSessions,
  tick,
} from "./relay-harness";

describe("chess on the relay", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetHarness();
  });
  afterEach(() => {
    stopSessions();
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

  it("moves go over HTTP and the echo is matched by ply and uci (no clientId, no actor)", async () => {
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

  it("drops the pending move with a notice when another move holds its ply", async () => {
    const t = open();
    t.session.start();
    await vi.waitFor(() => expect(t.relaySockets()).toHaveLength(1));
    const socket = t.relaySockets()[0] as FakeSocket;
    socket.open();
    send(socket, hello(500));
    await vi.waitFor(() => expect(t.session.state.get().match).not.toBeNull());
    expect(t.session.play("e2e4")).toBe(true);
    await vi.waitFor(() =>
      expect(t.world.requests).toContain("POST /api/games/chess/matches/match-1/move"),
    );
    // Whatever filled the client's ply, it was not the client's move.
    send(socket, relayEvents(501, event(2, "move", movePayload("d2d4", "white", 1))));
    expect(t.session.state.get().pending).toBeNull();
    expect(t.session.state.get().match?.moves).toEqual(["d2d4"]);
    expect(t.session.state.get().notice?.kind).toBe("stale");
  });

  it("sends a move again over HTTP when the first try fails while the relay stays live", async () => {
    const t = open((world) => {
      world.moveFailures = 1;
    });
    t.session.start();
    await vi.waitFor(() => expect(t.relaySockets()).toHaveLength(1));
    const socket = t.relaySockets()[0] as FakeSocket;
    socket.open();
    send(socket, hello(500));
    await vi.waitFor(() => expect(t.session.state.get().match).not.toBeNull());
    const posts = (): number =>
      t.world.requests.filter((r) => r === "POST /api/games/chess/matches/match-1/move").length;

    expect(t.session.play("e2e4")).toBe(true);
    await vi.waitFor(() => expect(posts()).toBe(1));
    expect(t.session.state.get().pending).toMatchObject({ uci: "e2e4" });
    expect(t.session.state.get().link).toBe("live");

    // The relay never reports a link problem, yet the move goes out again and is accepted.
    t.world.match = wireMatch({ seq: 2, moves: ["e2e4"], turn: "black" });
    await tick(4100);
    await vi.waitFor(() => expect(posts()).toBe(2));
    await vi.waitFor(() => expect(t.session.state.get().pending).toBeNull());
    expect(t.session.state.get().match?.moves).toEqual(["e2e4"]);
    expect(t.session.state.get().link).toBe("live");
  });

  it("catches up from the snapshot when the last relayed frame never arrives", async () => {
    const t = open();
    t.session.start();
    await vi.waitFor(() => expect(t.relaySockets()).toHaveLength(1));
    const socket = t.relaySockets()[0] as FakeSocket;
    socket.open();
    send(socket, hello(500));
    await vi.waitFor(() => expect(t.session.state.get().match).not.toBeNull());
    expect(t.session.state.get().match?.moves).toEqual([]);

    // The opponent moved and the relay was never told; no later frame shows the gap.
    t.world.match = wireMatch({ seq: 2, moves: ["e2e4"], turn: "black", yourColor: "black" });
    for (let waited = 0; waited < 3; waited++) {
      send(socket, { type: "pong" }); // keep the link alive across the quiet period
      await tick(5000);
    }
    await vi.waitFor(() => expect(t.session.state.get().match?.moves).toEqual(["e2e4"]));
    expect(t.session.state.get().link).toBe("live");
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
