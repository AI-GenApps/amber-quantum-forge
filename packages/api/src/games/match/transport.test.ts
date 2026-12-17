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
