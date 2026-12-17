import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FakeSocket } from "./helpers";
import { hello, open, resetHarness, send, stopSessions, tick } from "./relay-harness";

describe("transport selection", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetHarness();
  });
  afterEach(() => {
    stopSessions();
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
