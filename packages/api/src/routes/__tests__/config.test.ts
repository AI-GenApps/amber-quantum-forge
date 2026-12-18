import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../middleware/auth", () => ({
  authMiddleware: vi.fn(async (_c: unknown, next: () => Promise<void>) => next()),
  requireAdmin: vi.fn(async (_c: unknown, next: () => Promise<void>) => next()),
}));

let rows: Array<{ key: string; value: unknown }> = [];

vi.mock("@repo/db", () => ({
  db: { select: () => ({ from: async () => rows }) },
  appConfig: {},
  eq: vi.fn(),
}));

import configRoutes from "../config";

const RELAY_ENV = {
  MATCH_RELAY_URL: "https://relay.example.test",
  MATCH_RELAY_HMAC_SECRET: "hmac-secret",
  MATCH_RELAY_TOKEN_SECRET: "token-secret",
  MATCH_RELAY_PUBLIC_WS_URL: "wss://relay.example.test/v1/ws",
};

afterEach(() => {
  rows = [];
  vi.unstubAllEnvs();
});

function stubRelayEnv(overrides: Record<string, string> = {}) {
  for (const [key, value] of Object.entries({ ...RELAY_ENV, ...overrides })) {
    vi.stubEnv(key, value);
  }
}

describe("GET /app-metadata", () => {
  it("returns the stored config unchanged while the relay is off", async () => {
    for (const key of Object.keys(RELAY_ENV)) vi.stubEnv(key, "");
    rows = [{ key: "feature_flags", value: { chess: true } }];
    const res = await configRoutes.request("/app-metadata");
    expect(await res.json()).toEqual({ feature_flags: { chess: true } });
  });

  it("leaves out rows that are not registered public keys", async () => {
    for (const key of Object.keys(RELAY_ENV)) vi.stubEnv(key, "");
    rows = [
      { key: "unregistered_object", value: { a: 1 } },
      { key: "unregistered_list", value: ["b"] },
      { key: "version_config", value: { minVersion: "1.0.0" } },
    ];
    const res = await configRoutes.request("/app-metadata");
    expect(await res.json()).toEqual({ version_config: { minVersion: "1.0.0" } });
  });

  it("tells clients where the relay is once it is fully configured", async () => {
    stubRelayEnv();
    rows = [{ key: "feature_flags", value: { chess: true } }];
    const res = await configRoutes.request("/app-metadata");
    expect(await res.json()).toEqual({
      feature_flags: { chess: true },
      match_relay: { wsUrl: "wss://relay.example.test/v1/ws", protocol: "match.v1" },
    });
  });

  it("hides a half-configured relay", async () => {
    stubRelayEnv({ MATCH_RELAY_PUBLIC_WS_URL: "" });
    const res = await configRoutes.request("/app-metadata");
    expect(await res.json()).toEqual({});
  });

  it("never reports a secret", async () => {
    stubRelayEnv();
    const body = JSON.stringify(await (await configRoutes.request("/app-metadata")).json());
    expect(body).not.toContain("hmac-secret");
    expect(body).not.toContain("token-secret");
  });
});
