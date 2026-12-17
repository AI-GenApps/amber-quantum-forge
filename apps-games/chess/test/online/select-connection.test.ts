import { describe, expect, it, vi } from "vitest";
import type { ConnectionStatus, MatchConnection } from "../../src/online/net/connection";
import { createSelectedConnection } from "../../src/online/net/select-connection";
import { settle } from "./helpers";

const fakeConnection = (name: string, log: string[]) => {
  const state = { sent: [] as unknown[], accept: true };
  let emit: (status: ConnectionStatus) => void = () => undefined;
  const connection: MatchConnection = {
    start: vi.fn(() => log.push(`${name}:start`)),
    stop: vi.fn(() => log.push(`${name}:stop`)),
    nudge: vi.fn(() => log.push(`${name}:nudge`)),
    status: () => "live",
    send: (frame) => {
      state.sent.push(frame);
      return state.accept;
    },
  };
  return {
    connection,
    state,
    bind: (fn: typeof emit) => {
      emit = fn;
    },
    emit: (status: ConnectionStatus) => emit(status),
  };
};

const setup = (useRelay: boolean) => {
  const log: string[] = [];
  const statuses: ConnectionStatus[] = [];
  const relay = fakeConnection("relay", log);
  const legacy = fakeConnection("legacy", log);
  let unavailable: () => void = () => undefined;
  const selected = createSelectedConnection({
    discovery: { enabled: async () => useRelay },
    relay: (hooks) => {
      relay.bind(hooks.onStatus);
      unavailable = hooks.onUnavailable;
      return relay.connection;
    },
    legacy: (hooks) => {
      legacy.bind(hooks.onStatus);
      return legacy.connection;
    },
    onStatus: (status) => statuses.push(status),
  });
  return { selected, log, statuses, relay, legacy, giveUp: () => unavailable() };
};

describe("selected connection", () => {
  it("uses the relay when discovery enables it, and forwards its statuses", async () => {
    const t = setup(true);
    t.selected.start();
    expect(t.statuses).toEqual(["connecting"]);
    await settle();
    expect(t.log).toEqual(["relay:start"]);
    t.relay.emit("live");
    expect(t.statuses).toEqual(["connecting", "live"]);
  });

  it("uses the Vercel socket when the relay is not enabled", async () => {
    const t = setup(false);
    t.selected.start();
    await settle();
    expect(t.log).toEqual(["legacy:start"]);
    t.legacy.emit("polling");
    expect(t.statuses.at(-1)).toBe("polling");
  });

  it("hands over to the Vercel socket when the relay is unavailable, and silences the relay", async () => {
    const t = setup(true);
    t.selected.start();
    await settle();
    t.giveUp();
    expect(t.log).toEqual(["relay:start", "relay:stop", "legacy:start"]);
    t.relay.emit("closed");
    t.relay.emit("live");
    expect(t.statuses).not.toContain("live");
    t.legacy.emit("live");
    expect(t.statuses.at(-1)).toBe("live");
  });

  it("sends through the active transport (the relay answers false, so the session uses HTTP)", async () => {
    const t = setup(true);
    expect(t.selected.send({ t: "x" })).toBe(false);
    t.selected.start();
    await settle();
    t.relay.state.accept = false;
    expect(t.selected.send({ t: "move" })).toBe(false);
    t.giveUp();
    expect(t.selected.send({ t: "move" })).toBe(true);
    expect(t.legacy.state.sent).toEqual([{ t: "move" }]);
  });

  it("does not start a transport once stopped before discovery answered", async () => {
    const t = setup(true);
    t.selected.start();
    t.selected.stop();
    await settle();
    expect(t.log).toEqual([]);
    expect(t.statuses.at(-1)).toBe("closed");
  });

  it("stops and nudges the active transport", async () => {
    const t = setup(false);
    t.selected.start();
    await settle();
    t.selected.nudge();
    t.selected.stop();
    expect(t.log).toEqual(["legacy:start", "legacy:nudge", "legacy:stop"]);
  });
});
