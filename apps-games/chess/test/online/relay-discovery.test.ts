import { describe, expect, it, vi } from "vitest";
import {
  createRelayDiscovery,
  NEGATIVE_TTL_MS,
  POSITIVE_TTL_MS,
  relayEnabledIn,
} from "../../src/online/net/relay-discovery";

const config = (flag: unknown, wsUrl: unknown = "wss://relay.test/v1/ws") => ({
  feature_flags: { chessRealtimeRelay: flag },
  match_relay: { wsUrl, protocol: "match.v1" },
});

describe("relayEnabledIn", () => {
  it("needs both the flag and a socket address", () => {
    expect(relayEnabledIn(config(true))).toBe(true);
    expect(relayEnabledIn(config(false))).toBe(false);
    expect(relayEnabledIn(config("relay"))).toBe(false);
    expect(relayEnabledIn(config(true, "https://relay.test"))).toBe(false);
    expect(relayEnabledIn(config(true, null))).toBe(false);
    expect(relayEnabledIn({ feature_flags: { chessRealtimeRelay: true } })).toBe(false);
    expect(relayEnabledIn({ match_relay: config(true).match_relay })).toBe(false);
    expect(relayEnabledIn(null)).toBe(false);
    expect(relayEnabledIn([])).toBe(false);
  });
});

const setup = (respond: () => Promise<Response>) => {
  let nowMs = 0;
  const fetch = vi.fn(async (_url: string, _init?: RequestInit) => respond());
  const discovery = createRelayDiscovery({ base: "https://api.test", fetch, now: () => nowMs });
  return {
    discovery,
    fetch,
    advance: (ms: number) => {
      nowMs += ms;
    },
  };
};

const ok = (body: unknown) => async () => new Response(JSON.stringify(body), { status: 200 });

describe("relay discovery", () => {
  it("reads the public config once and caches the answer", async () => {
    const t = setup(ok(config(true)));
    expect(await t.discovery.enabled()).toBe(true);
    expect(await t.discovery.enabled()).toBe(true);
    expect(t.fetch).toHaveBeenCalledTimes(1);
    expect(t.fetch.mock.calls[0]?.[0]).toBe("https://api.test/api/config/app-metadata");
    t.advance(POSITIVE_TTL_MS);
    await t.discovery.enabled();
    expect(t.fetch).toHaveBeenCalledTimes(2);
  });

  it("shares one request between callers that ask at once", async () => {
    const t = setup(ok(config(true)));
    const answers = await Promise.all([t.discovery.enabled(), t.discovery.enabled()]);
    expect(answers).toEqual([true, true]);
    expect(t.fetch).toHaveBeenCalledTimes(1);
  });

  it("falls back (false) when the config cannot be read, and tries again soon", async () => {
    let fail = true;
    const t = setup(async () => {
      if (fail) throw new Error("offline");
      return new Response(JSON.stringify(config(true)), { status: 200 });
    });
    expect(await t.discovery.enabled()).toBe(false);
    expect(await t.discovery.enabled()).toBe(false);
    expect(t.fetch).toHaveBeenCalledTimes(1);
    fail = false;
    t.advance(NEGATIVE_TTL_MS);
    expect(await t.discovery.enabled()).toBe(true);
  });

  it("treats an error status like a failure", async () => {
    const t = setup(async () => new Response("{}", { status: 500 }));
    expect(await t.discovery.enabled()).toBe(false);
  });
});
