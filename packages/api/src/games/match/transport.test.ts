import {
  RELAY_PUBLISH_PATH,
  type RelayPublishFrame,
  readSignatureHeaders,
  verifyRequest,
} from "@repo/match-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readMatchConfig, relayDiscovery } from "./config";
import {
  FanoutTransport,
  NullTransport,
  RelayTransport,
  resolveMatchTransport,
  sharedMatchTransport,
} from "./transport";

const frame: RelayPublishFrame = { gameId: "ref", matchId: "m1", payload: { seq: 1 } };
const secret = "relay-hmac-secret";

afterEach(() => vi.restoreAllMocks());

describe("RelayTransport", () => {
  it("posts a signed publish request to /v1/publish", async () => {
    const seen: { url: string; init: RequestInit }[] = [];
    const fetchImpl = (async (url: string, init: RequestInit) => {
      seen.push({ url, init });
      return new Response("{}", { status: 200 });
    }) as unknown as typeof fetch;
    const transport = new RelayTransport({
      baseUrl: "https://relay.example.test/",
      hmacSecret: secret,
      fetchImpl,
    });
    await transport.publish(frame);
    expect(seen).toHaveLength(1);
    expect(seen[0]?.url).toBe(`https://relay.example.test${RELAY_PUBLISH_PATH}`);
    expect(seen[0]?.init.method).toBe("POST");
    const body = String(seen[0]?.init.body);
    expect(JSON.parse(body)).toEqual(frame);
    const headers = new Headers(seen[0]?.init.headers);
    expect(await verifyRequest(secret, readSignatureHeaders(headers), body)).toEqual({ ok: true });
  });

  it("never throws: network errors, timeouts and non-2xx are logged", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const failing = new RelayTransport({
      baseUrl: "https://relay.example.test",
      hmacSecret: secret,
      fetchImpl: (async () => {
        throw new Error("connect ECONNREFUSED");
      }) as unknown as typeof fetch,
    });
    await expect(failing.publish(frame)).resolves.toBeUndefined();
    const rejecting = new RelayTransport({
      baseUrl: "https://relay.example.test",
      hmacSecret: secret,
      fetchImpl: (async () => new Response("no", { status: 503 })) as unknown as typeof fetch,
    });
    await expect(rejecting.publish(frame)).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledTimes(2);
    expect(String(log.mock.calls[0]?.[0])).toContain("match_relay_publish_failed");
    expect(String(log.mock.calls[0]?.[0])).not.toContain(secret);
  });

  it("aborts a hung relay after the timeout", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchImpl = ((_url: string, init: RequestInit) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as unknown as typeof fetch;
    const transport = new RelayTransport({
      baseUrl: "https://relay.example.test",
      hmacSecret: secret,
      timeoutMs: 20,
      fetchImpl,
    });
    const started = Date.now();
    await transport.publish(frame);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("RelayTransport circuit breaker", () => {
  function hanging(calls: { n: number }) {
    return ((_url: string, init: RequestInit) => {
      calls.n += 1;
      return new Promise((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }) as unknown as typeof fetch;
  }

  it("stops sending, and adds no latency, after repeated timeouts", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const calls = { n: 0 };
    let now = 1_000_000;
    const transport = new RelayTransport({
      baseUrl: "https://relay.example.test",
      hmacSecret: secret,
      timeoutMs: 10,
      failureThreshold: 3,
      cooldownMs: 30_000,
      fetchImpl: hanging(calls),
      nowMs: () => now,
    });
    for (let i = 0; i < 3; i += 1) await transport.publish(frame);
    expect(calls.n).toBe(3);
    const started = Date.now();
    for (let i = 0; i < 20; i += 1) await transport.publish(frame);
    expect(calls.n).toBe(3);
    expect(Date.now() - started).toBeLessThan(10);
    now += 29_999;
    await transport.publish(frame);
    expect(calls.n).toBe(3);
  });

  it("lets one probe through after the cooldown and closes on success", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let now = 1_000_000;
    let healthy = false;
    let calls = 0;
    const fetchImpl = (async () => {
      calls += 1;
      if (!healthy) throw new Error("connect ETIMEDOUT");
      return new Response("{}", { status: 200 });
    }) as unknown as typeof fetch;
    const transport = new RelayTransport({
      baseUrl: "https://relay.example.test",
      hmacSecret: secret,
      failureThreshold: 2,
      cooldownMs: 1_000,
      fetchImpl,
      nowMs: () => now,
    });
    await transport.publish(frame);
    await transport.publish(frame);
    expect(calls).toBe(2);
    await transport.publish(frame);
    expect(calls).toBe(2);
    now += 1_000;
    await transport.publish(frame); // probe, fails: stays open for another cooldown
    expect(calls).toBe(3);
    await transport.publish(frame);
    expect(calls).toBe(3);
    now += 1_000;
    healthy = true;
    await transport.publish(frame); // probe succeeds: closed
    await transport.publish(frame);
    await transport.publish(frame);
    expect(calls).toBe(6);
  });

  it("lets only one probe fly while it is in flight", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let now = 1_000_000;
    const calls = { n: 0 };
    const transport = new RelayTransport({
      baseUrl: "https://relay.example.test",
      hmacSecret: secret,
      timeoutMs: 30,
      failureThreshold: 1,
      cooldownMs: 100,
      fetchImpl: hanging(calls),
      nowMs: () => now,
    });
    await transport.publish(frame);
    expect(calls.n).toBe(1);
    now += 100;
    await Promise.all([
      transport.publish(frame),
      transport.publish(frame),
      transport.publish(frame),
    ]);
    expect(calls.n).toBe(2);
  });

  it("does not count a 4xx answer as the relay being down", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let calls = 0;
    const transport = new RelayTransport({
      baseUrl: "https://relay.example.test",
      hmacSecret: secret,
      failureThreshold: 2,
      fetchImpl: (async () => {
        calls += 1;
        return new Response("no", { status: 401 });
      }) as unknown as typeof fetch,
    });
    for (let i = 0; i < 5; i += 1) await transport.publish(frame);
    expect(calls).toBe(5);
  });

  it("counts 5xx answers", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let calls = 0;
    const transport = new RelayTransport({
      baseUrl: "https://relay.example.test",
      hmacSecret: secret,
      failureThreshold: 2,
      fetchImpl: (async () => {
        calls += 1;
        return new Response("no", { status: 503 });
      }) as unknown as typeof fetch,
    });
    for (let i = 0; i < 5; i += 1) await transport.publish(frame);
    expect(calls).toBe(2);
  });
});

describe("FanoutTransport and NullTransport", () => {
  it("delivers to every member and survives one that throws", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const received: RelayPublishFrame[] = [];
    const fanout = new FanoutTransport([
      {
        publish: async () => {
          throw new Error("down");
        },
      },
      { publish: async (f) => void received.push(f) },
    ]);
    await expect(fanout.publish(frame)).resolves.toBeUndefined();
    expect(received).toEqual([frame]);
  });

  it("drops frames", async () => {
    await expect(new NullTransport().publish(frame)).resolves.toBeUndefined();
  });
});

describe("resolveMatchTransport", () => {
  it("is off without MATCH_RELAY_URL", () => {
    expect(resolveMatchTransport(readMatchConfig({}))).toBeInstanceOf(NullTransport);
  });

  it("uses the relay when URL and secret are set", () => {
    const config = readMatchConfig({
      MATCH_RELAY_URL: "https://relay.example.test",
      MATCH_RELAY_HMAC_SECRET: secret,
    });
    expect(resolveMatchTransport(config)).toBeInstanceOf(RelayTransport);
  });

  it("degrades to off (and says so) when the secret is missing", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const config = readMatchConfig({ MATCH_RELAY_URL: "https://relay.example.test" });
    expect(resolveMatchTransport(config)).toBeInstanceOf(NullTransport);
    expect(String(log.mock.calls[0]?.[0])).toContain("match_relay_misconfigured");
  });
});

describe("sharedMatchTransport", () => {
  it("resolves once and hands every game the same transport", () => {
    expect(sharedMatchTransport()).toBe(sharedMatchTransport());
  });
});

describe("relayDiscovery", () => {
  const full = {
    MATCH_RELAY_URL: "https://relay.example.test",
    MATCH_RELAY_HMAC_SECRET: secret,
    MATCH_RELAY_TOKEN_SECRET: "token-secret",
    MATCH_RELAY_PUBLIC_WS_URL: "wss://relay.example.test/v1/ws",
  };

  it("names the socket URL and sub-protocol when everything is set", () => {
    expect(relayDiscovery(readMatchConfig(full))).toEqual({
      wsUrl: "wss://relay.example.test/v1/ws",
      protocol: "match.v1",
    });
  });

  it("is null while any part is missing", () => {
    for (const key of Object.keys(full)) {
      expect(relayDiscovery(readMatchConfig({ ...full, [key]: "" }))).toBeNull();
    }
  });
});
