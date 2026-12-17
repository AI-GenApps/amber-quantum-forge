import { verifyRelayToken } from "@repo/match-core";
import { describe, expect, it } from "vitest";
import { fakeAdapter, harness, NOW, TOKEN_SECRET } from "./route-test-support";

const post = (h: ReturnType<typeof harness>, path: string, token: string | null = "player-token") =>
  h.app.fetch(
    new Request(`http://localhost${path}`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }),
  );

describe("POST /:gameId/matches/:matchId/relay-token", () => {
  it("issues a token pinned to the match, carrying the opaque id and seat", async () => {
    const h = harness();
    h.registry.register(fakeAdapter("fake", { relayAccess: { sub: "seat-opaque", seat: 1 } }));
    const res = await post(h, "/fake/matches/m1/relay-token");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({
      url: "wss://relay.example.test/v1/ws",
      protocol: "match.v1",
      expiresAt: new Date(NOW + 600_000).toISOString(),
    });
    const verified = await verifyRelayToken(TOKEN_SECRET, body.token, {
      nowMs: NOW,
      expected: { gameId: "fake", matchId: "m1" },
    });
    expect(verified).toMatchObject({
      ok: true,
      claims: { sub: "seat-opaque", gameId: "fake", matchId: "m1", seat: 1 },
    });
    expect(JSON.stringify(body)).not.toContain("uid-1");
  });

  it("issues a spectator token without a seat", async () => {
    const h = harness();
    h.registry.register(fakeAdapter("fake", { relayAccess: { sub: "watcher" } }));
    const body = await (await post(h, "/fake/matches/m1/relay-token")).json();
    const verified = await verifyRelayToken(TOKEN_SECRET, body.token, { nowMs: NOW });
    expect(verified).toMatchObject({ ok: true });
    if (verified.ok) expect(verified.claims.seat).toBeUndefined();
  });

  it("requires a valid API token", async () => {
    const h = harness();
    h.registry.register(fakeAdapter());
    expect((await post(h, "/fake/matches/m1/relay-token", null)).status).toBe(401);
    expect((await post(h, "/fake/matches/m1/relay-token", "wrong")).status).toBe(401);
  });

  it("answers 404 when the caller has no seat, the game is unknown or has no relay support", async () => {
    const h = harness();
    h.registry.register(fakeAdapter("fake", { relayAccess: null }));
    h.registry.register({ gameId: "norelay", advance: async () => ({}) });
    expect((await post(h, "/fake/matches/m1/relay-token")).status).toBe(404);
    expect((await post(h, "/unknown/matches/m1/relay-token")).status).toBe(404);
    expect((await post(h, "/norelay/matches/m1/relay-token")).status).toBe(404);
  });

  it("is unavailable while the relay is off", async () => {
    const offline = harness({ env: { MATCH_RELAY_URL: "" } });
    offline.registry.register(fakeAdapter());
    expect((await post(offline, "/fake/matches/m1/relay-token")).status).toBe(503);
    const noPublishSecret = harness({ env: { MATCH_RELAY_HMAC_SECRET: "" } });
    noPublishSecret.registry.register(fakeAdapter());
    expect((await post(noPublishSecret, "/fake/matches/m1/relay-token")).status).toBe(503);
    const noSecret = harness({ env: { MATCH_RELAY_TOKEN_SECRET: "" } });
    noSecret.registry.register(fakeAdapter());
    expect((await post(noSecret, "/fake/matches/m1/relay-token")).status).toBe(503);
  });
});
