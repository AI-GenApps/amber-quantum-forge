import { Hono } from "hono";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { signAccessToken } from "../../lib/jwt";
import { EnvironmentGameTokenVerifier, signGameToken } from "../tokens";
import {
  FirebaseClaimAdminAuthorizer,
  LUDO_ADMIN_CLAIM_CACHE_TTL_MS,
  LUDO_DEBUG_ADMIN_CLAIM,
  type LudoAdminAuthorizer,
} from "./admin-auth";
import type { LudoEnvironment } from "./contracts";
import { FunctionDiceSource } from "./dice";
import { InMemoryLudoEconomyStore } from "./economy-store";
import { InMemoryMatchViewPublisher } from "./match-view-publisher";
import { InMemoryLudoStore } from "./memory-store";
import { createLudoRoutes } from "./routes";
import { createMatch, joinMatch, processCommand } from "./service";

const ADMIN_UID = "admin-uid";
const PLAYER_UID = "player-uid";

const authorizer: LudoAdminAuthorizer = { isAdmin: async (uid) => uid === ADMIN_UID };

async function token(sub: string): Promise<string> {
  return signAccessToken({
    sub,
    uid: sub,
    email: "x@example.test",
    emailVerified: true,
    provider: "google.com",
    admin: false,
  });
}

function harness() {
  const store = new InMemoryLudoStore();
  const economyStore = new InMemoryLudoEconomyStore();
  const matchViewPublisher = new InMemoryMatchViewPublisher();
  const app = new Hono();
  app.route(
    "/games/ludo",
    createLudoRoutes({
      signSessionToken: async () => "unused",
      verifyGameToken: new EnvironmentGameTokenVerifier(),
      store,
      economyStore,
      matchViewPublisher,
      adminAuthorizer: authorizer,
    }),
  );
  return { app, store, economyStore, matchViewPublisher };
}

async function post(
  app: Hono,
  path: string,
  options: { token?: string; body?: unknown; rawBody?: string } = {},
): Promise<Response> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  return app.request(`/games/ludo${path}`, {
    method: "POST",
    headers,
    body: options.rawBody ?? JSON.stringify(options.body ?? {}),
  });
}

async function get(app: Hono, path: string, bearer?: string): Promise<Response> {
  const headers: Record<string, string> = {};
  if (bearer) headers.Authorization = `Bearer ${bearer}`;
  return app.request(`/games/ludo${path}`, { method: "GET", headers });
}

let counter = 0;

async function activeMatch(
  store: InMemoryLudoStore,
  environment: LudoEnvironment = "debug",
): Promise<string> {
  const id = counter++;
  const created = await createMatch(
    store,
    environment,
    { subject: "alice", mode: "classic", seats: 2, idempotencyKey: `c-${id}` },
    "direct",
  );
  const matchId = created.matchState.matchId;
  await joinMatch(store, environment, { subject: "bob", matchId, idempotencyKey: `j-${id}` });
  return matchId;
}

function rollsOf(
  store: InMemoryLudoStore,
  matchId: string,
  environment: LudoEnvironment = "debug",
) {
  return store
    .snapshot(environment)
    .events.filter((e) => e.matchId === matchId && e.eventType === "dice_rolled")
    .sort((a, b) => a.sequence - b.sequence)
    .map((e) => (e.payload as { roll: number }).roll);
}

const ADMIN_ROUTES = (matchId: string) => [
  { path: `/debug/admin/matches/${matchId}/dice`, body: { values: [6] } },
  { path: "/debug/admin/wallet/grant", body: { subject: "p", coins: 1 } },
  { path: `/debug/admin/matches/${matchId}/expire-turn`, body: {} },
  { path: `/debug/admin/matches/${matchId}/surrender`, body: { seat: 0 } },
];

let savedFlag: string | undefined;
beforeEach(() => {
  savedFlag = process.env.LUDO_DEBUG_ADMIN_ENABLED;
  delete process.env.LUDO_DEBUG_ADMIN_ENABLED;
  vi.spyOn(console, "info").mockImplementation(() => undefined);
});
afterEach(() => {
  if (savedFlag === undefined) delete process.env.LUDO_DEBUG_ADMIN_ENABLED;
  else process.env.LUDO_DEBUG_ADMIN_ENABLED = savedFlag;
  vi.restoreAllMocks();
});

describe("Ludo debug admin: availability", () => {
  it("returns the app's plain 404 for every admin route in production, even for an admin", async () => {
    const { app, store } = harness();
    const matchId = await activeMatch(store, "production");
    const unknown = await app.request("/games/ludo/production/definitely-not-a-route", {
      method: "POST",
    });
    const adminToken = await token(ADMIN_UID);
    for (const route of [
      { path: `/production/admin/matches/${matchId}/dice`, body: { values: [6] } },
      { path: "/production/admin/wallet/grant", body: { subject: "p", coins: 1 } },
      { path: `/production/admin/matches/${matchId}/expire-turn`, body: {} },
    ]) {
      for (const bearer of [adminToken, undefined]) {
        const response = await post(app, route.path, { token: bearer, body: route.body });
        expect(response.status).toBe(404);
        expect(await response.text()).toBe(await unknown.clone().text());
      }
    }
  });

  it("is 404 for a non-game environment", async () => {
    const { app } = harness();
    const response = await post(app, "/prod/admin/wallet/grant", {
      token: await token(ADMIN_UID),
      body: { subject: "p", coins: 1 },
    });
    expect(response.status).toBe(404);
  });

  it("is 404 when LUDO_DEBUG_ADMIN_ENABLED=false, and on by default", async () => {
    const { app, store } = harness();
    const matchId = await activeMatch(store);
    const adminToken = await token(ADMIN_UID);
    process.env.LUDO_DEBUG_ADMIN_ENABLED = "false";
    for (const route of ADMIN_ROUTES(matchId)) {
      expect((await post(app, route.path, { token: adminToken, body: route.body })).status).toBe(
        404,
      );
    }
    process.env.LUDO_DEBUG_ADMIN_ENABLED = "true";
    expect(
      (
        await post(app, "/debug/admin/wallet/grant", {
          token: adminToken,
          body: { subject: "p", coins: 1 },
        })
      ).status,
    ).toBe(200);
  });
});

describe("Ludo debug admin: authentication and authorization", () => {
  it("rejects a missing or invalid token with 401", async () => {
    const { app, store } = harness();
    const matchId = await activeMatch(store);
    for (const route of ADMIN_ROUTES(matchId)) {
      expect((await post(app, route.path, { body: route.body })).status).toBe(401);
      expect((await post(app, route.path, { token: "garbage", body: route.body })).status).toBe(
        401,
      );
    }
    const unauthenticated = await post(app, "/debug/admin/wallet/grant", {
      body: { subject: "p", coins: 1 },
    });
    expect(((await unauthenticated.json()) as { error: { code: string } }).error.code).toBe(
      "ludo_authentication_required",
    );
  });

  it("rejects a valid token whose uid is not an admin with 403 and changes nothing", async () => {
    const { app, store, economyStore } = harness();
    const matchId = await activeMatch(store);
    const playerToken = await token(PLAYER_UID);
    for (const route of ADMIN_ROUTES(matchId)) {
      expect((await post(app, route.path, { token: playerToken, body: route.body })).status).toBe(
        403,
      );
    }
    expect(await economyStore.getBalance("debug", "p", "coins")).toBe(0);
    expect(store.snapshot("debug").debugDice ?? []).toEqual([]);
    expect(store.snapshot("debug").events.filter((e) => e.matchId === matchId)).toHaveLength(0);
  });

  it("works for staging as well as debug", async () => {
    const { app } = harness();
    const response = await post(app, "/staging/admin/wallet/grant", {
      token: await token(ADMIN_UID),
      body: { subject: "p", diamonds: 3 },
    });
    expect(response.status).toBe(200);
  });
});

describe("Ludo debug admin: scripted dice", () => {
  it("queues values consumed FIFO by roll_dice (any seat), then falls back to the normal source", async () => {
    const { app, store } = harness();
    const matchId = await activeMatch(store);
    const adminToken = await token(ADMIN_UID);

    const queued = await post(app, `/debug/admin/matches/${matchId}/dice`, {
      token: adminToken,
      body: { values: [6, 3] },
    });
    expect(queued.status).toBe(200);
    expect(await queued.json()).toEqual({ match_id: matchId, queued: 2, queue: [6, 3] });
    const more = await post(app, `/debug/admin/matches/${matchId}/dice`, {
      token: adminToken,
      body: { values: [1] },
    });
    expect(((await more.json()) as { queue: number[] }).queue).toEqual([6, 3, 1]);

    const fallback = { diceSource: new FunctionDiceSource(() => 2) };
    const command = (subject: string, type: "roll_dice", key: string) =>
      processCommand(store, "debug", subject, { type, matchId, idempotencyKey: key }, fallback);
    // alice: scripted 6 -> must move a token out of the yard, then rolls again.
    await command("alice", "roll_dice", "r1");
    await processCommand(
      store,
      "debug",
      "alice",
      { type: "move_token", matchId, tokenId: 0, idempotencyKey: "m1" },
      fallback,
    );
    // alice: scripted 3 -> token 0 moves on; turn passes to bob.
    await command("alice", "roll_dice", "r2");
    await processCommand(
      store,
      "debug",
      "alice",
      { type: "move_token", matchId, tokenId: 0, idempotencyKey: "m2" },
      fallback,
    );
    // bob (another seat): scripted 1 -> no legal move, then the queue is empty.
    await command("bob", "roll_dice", "r3");
    expect(rollsOf(store, matchId)).toEqual([6, 3, 1]);
    expect(store.snapshot("debug").debugDice ?? []).toEqual([]);

    // Alice's next roll falls back to the injected source (2).
    await command("alice", "roll_dice", "r4");
    expect(rollsOf(store, matchId)).toEqual([6, 3, 1, 2]);
  });

  it("an idempotent replay of a roll does not consume another scripted value", async () => {
    const { app, store } = harness();
    const matchId = await activeMatch(store);
    await post(app, `/debug/admin/matches/${matchId}/dice`, {
      token: await token(ADMIN_UID),
      body: { values: [1, 1] },
    });
    const run = () =>
      processCommand(
        store,
        "debug",
        "alice",
        { type: "roll_dice", matchId, idempotencyKey: "same" },
        { diceSource: new FunctionDiceSource(() => 4) },
      );
    await run();
    await run();
    expect(store.snapshot("debug").debugDice?.[0]?.values).toEqual([1]);
  });

  it("a rejected roll (wrong turn) leaves the queue untouched", async () => {
    const { app, store } = harness();
    const matchId = await activeMatch(store);
    await post(app, `/debug/admin/matches/${matchId}/dice`, {
      token: await token(ADMIN_UID),
      body: { values: [5] },
    });
    await expect(
      processCommand(store, "debug", "bob", { type: "roll_dice", matchId, idempotencyKey: "x" }),
    ).rejects.toThrow();
    expect(store.snapshot("debug").debugDice?.[0]?.values).toEqual([5]);
  });

  it("never consumes a scripted value in production, even if a row exists", async () => {
    const { store } = harness();
    const matchId = await activeMatch(store, "production");
    await store.transact("production", async (state) => {
      state.debugDice = [
        {
          matchId,
          environment: "production",
          values: [6, 6, 6],
          updatedAt: new Date().toISOString(),
        },
      ];
      return undefined;
    });
    await processCommand(
      store,
      "production",
      "alice",
      { type: "roll_dice", matchId, idempotencyKey: "p1" },
      { diceSource: new FunctionDiceSource(() => 2) },
    );
    expect(rollsOf(store, matchId, "production")).toEqual([2]);
    expect(store.snapshot("production").debugDice?.[0]?.values).toEqual([6, 6, 6]);
  });

  it("404s for an unknown match", async () => {
    const { app } = harness();
    const response = await post(app, "/debug/admin/matches/no-such-match/dice", {
      token: await token(ADMIN_UID),
      body: { values: [6] },
    });
    expect(response.status).toBe(404);
  });
});

describe("Ludo debug admin: wallet grant", () => {
  it("credits coins and diamonds through the wallet ledger and returns the wallet", async () => {
    const { app, economyStore } = harness();
    const response = await post(app, "/debug/admin/wallet/grant", {
      token: await token(ADMIN_UID),
      body: { subject: "player-1", coins: 500, diamonds: 7 },
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      coins: 500,
      diamonds: 7,
      granted: { coins: 500, diamonds: 7 },
    });
    const ledger = await economyStore.listWalletTransactions("debug", "player-1", "coins");
    expect(ledger).toHaveLength(1);
    expect(ledger[0]).toMatchObject({
      delta: 500,
      balanceAfter: 500,
      reason: "admin_adjustment",
      sourceRef: "debug_admin_grant",
    });
    expect(await economyStore.getBalance("debug", "player-1", "diamonds")).toBe(7);

    // A second grant adds to the balance (each call is its own ledger entry).
    const again = await post(app, "/debug/admin/wallet/grant", {
      token: await token(ADMIN_UID),
      body: { subject: "player-1", coins: 10 },
    });
    expect(((await again.json()) as { coins: number }).coins).toBe(510);
  });

  it("logs a structured line for each admin action without secrets", async () => {
    const { app } = harness();
    const adminToken = await token(ADMIN_UID);
    await post(app, "/debug/admin/wallet/grant", {
      token: adminToken,
      body: { subject: "player-1", coins: 5 },
    });
    const info = vi.mocked(console.info).mock.calls.map((call) => String(call[0]));
    const line = info.find((entry) => entry.includes("ludo_debug_admin_action"));
    expect(line).toBeDefined();
    expect(JSON.parse(line as string)).toMatchObject({
      action: "wallet_grant",
      uid: ADMIN_UID,
      subject: "player-1",
      environment: "debug",
    });
    expect(line).not.toContain(adminToken);
  });
});

describe("Ludo debug admin: expire-turn", () => {
  it("forces the current turn to time out, advancing the turn and the miss count", async () => {
    const { app, store, matchViewPublisher } = harness();
    const matchId = await activeMatch(store);
    const response = await post(app, `/debug/admin/matches/${matchId}/expire-turn`, {
      token: await token(ADMIN_UID),
    });
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      match_state: { current_player_index: number; phase: string; status: string };
    };
    expect(body.match_state.current_player_index).toBe(1);
    expect(body.match_state.phase).toBe("awaiting_roll");
    expect(body.match_state.status).toBe("active");

    const snapshot = store.snapshot("debug");
    expect(snapshot.players.find((p) => p.matchId === matchId && p.seat === 0)?.missCount).toBe(1);
    expect(snapshot.events.filter((e) => e.matchId === matchId).map((e) => e.eventType)).toEqual([
      "turn_timed_out",
    ]);
    expect(matchViewPublisher.latestFor(matchId)?.matchState.currentPlayerIndex).toBe(1);

    // Expiring again times out bob's (fresh) turn.
    await post(app, `/debug/admin/matches/${matchId}/expire-turn`, {
      token: await token(ADMIN_UID),
    });
    expect(
      store.snapshot("debug").players.find((p) => p.matchId === matchId && p.seat === 1)?.missCount,
    ).toBe(1);
  });

  it("forfeits a seat after the usual three consecutive misses in a direct match", async () => {
    const { app, store } = harness();
    const matchId = await activeMatch(store);
    const adminToken = await token(ADMIN_UID);
    // alice, bob, alice, bob, alice: alice reaches 3 misses -> forfeited -> bob wins.
    for (let i = 0; i < 5; i++) {
      await post(app, `/debug/admin/matches/${matchId}/expire-turn`, { token: adminToken });
    }
    const row = store.snapshot("debug").matches.find((m) => m.matchId === matchId);
    expect(row?.status).toBe("finished");
    const finished = await post(app, `/debug/admin/matches/${matchId}/expire-turn`, {
      token: adminToken,
    });
    expect(finished.status).toBe(409);
  });

  it("404s for an unknown match", async () => {
    const { app } = harness();
    const response = await post(app, "/debug/admin/matches/nope/expire-turn", {
      token: await token(ADMIN_UID),
    });
    expect(response.status).toBe(404);
  });
});

describe("Ludo debug admin: surrender", () => {
  it("forfeits the seat, finishes a 2-seat match with the opponent winning and publishes it", async () => {
    const { app, store, matchViewPublisher } = harness();
    const matchId = await activeMatch(store);
    const response = await post(app, `/debug/admin/matches/${matchId}/surrender`, {
      token: await token(ADMIN_UID),
      body: { seat: 0 },
    });
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      match_state: { status: string; winner_order: number[] };
    };
    expect(body.match_state.status).toBe("finished");
    expect(body.match_state.winner_order).toEqual([1, 0]);
    expect(
      store
        .snapshot("debug")
        .events.filter((e) => e.matchId === matchId)
        .map((e) => e.eventType),
    ).toEqual(["seat_forfeited", "match_finished"]);
    expect(matchViewPublisher.latestFor(matchId)?.matchState.status).toBe("finished");
  });

  it("ends a matchmaking-origin match that expire-turn can only bot-fill", async () => {
    const { app, store } = harness();
    const created = await createMatch(
      store,
      "debug",
      { subject: "mm-a", mode: "classic", seats: 2, idempotencyKey: "mm-c" },
      "matchmaking",
    );
    const matchId = created.matchState.matchId;
    await joinMatch(store, "debug", { subject: "mm-b", matchId, idempotencyKey: "mm-j" });
    const adminToken = await token(ADMIN_UID);
    for (let i = 0; i < 8; i++) {
      await post(app, `/debug/admin/matches/${matchId}/expire-turn`, { token: adminToken });
    }
    expect(store.snapshot("debug").matches.find((m) => m.matchId === matchId)?.status).toBe(
      "active",
    );
    const response = await post(app, `/debug/admin/matches/${matchId}/surrender`, {
      token: adminToken,
      body: { seat: 1 },
    });
    expect(response.status).toBe(200);
    expect(store.snapshot("debug").matches.find((m) => m.matchId === matchId)?.status).toBe(
      "finished",
    );
  });

  it("returns 409 for a finished match, 404 for an unknown match and 400 for bad bodies/seats", async () => {
    const { app, store } = harness();
    const matchId = await activeMatch(store);
    const adminToken = await token(ADMIN_UID);
    const url = `/debug/admin/matches/${matchId}/surrender`;
    for (const body of [{}, { seat: "0" }, { seat: 1.5 }, { seat: -1 }, { seat: 9 }]) {
      expect((await post(app, url, { token: adminToken, body })).status).toBe(400);
    }
    expect((await post(app, url, { token: adminToken, body: { seat: 0, extra: 1 } })).status).toBe(
      400,
    );
    expect((await post(app, url, { token: adminToken, rawBody: "nope" })).status).toBe(400);
    // Seat 3 is a valid number but not in this 2-seat match.
    expect((await post(app, url, { token: adminToken, body: { seat: 3 } })).status).toBe(400);
    expect(
      (
        await post(app, "/debug/admin/matches/nope/surrender", {
          token: adminToken,
          body: { seat: 0 },
        })
      ).status,
    ).toBe(404);
    expect((await post(app, url, { token: adminToken, body: { seat: 0 } })).status).toBe(200);
    const again = await post(app, url, { token: adminToken, body: { seat: 1 } });
    expect(again.status).toBe(409);
  });

  it("player command POST /matches/:id/commands {type:'surrender'} returns 200 { match_state, idempotent }", async () => {
    const keys = [
      "GAME_TOKEN_SECRET_LUDO_DEBUG",
      "GAME_TOKEN_ISSUER",
      "GAME_TOKEN_AUDIENCE",
    ] as const;
    const saved = keys.map((k) => process.env[k]);
    const secret = "ludo-surrender-test-secret-with-at-least-32-chars";
    process.env.GAME_TOKEN_SECRET_LUDO_DEBUG = secret;
    process.env.GAME_TOKEN_ISSUER = "https://issuer.test/games";
    process.env.GAME_TOKEN_AUDIENCE = "ludo-api-test";
    try {
      const { app, store } = harness();
      const matchId = await activeMatch(store);
      const bobToken = await signGameToken(
        {
          appId: "ludo",
          environment: "debug",
          secret,
          issuer: "https://issuer.test/games",
          audience: "ludo-api-test",
        },
        { subject: "bob", role: "player" },
        300,
      );
      const send = () =>
        app.request(`/games/ludo/debug/matches/${matchId}/commands`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${bobToken}` },
          body: JSON.stringify({
            type: "surrender",
            match_id: matchId,
            idempotency_key: "bob-surrender",
          }),
        });
      const first = await send();
      expect(first.status).toBe(200);
      const body = (await first.json()) as {
        idempotent: boolean;
        match_state: { status: string; winner_order: number[] };
      };
      expect(body.idempotent).toBe(false);
      expect(body.match_state.status).toBe("finished");
      expect(body.match_state.winner_order).toEqual([0, 1]);
      expect(((await (await send()).json()) as { idempotent: boolean }).idempotent).toBe(true);
    } finally {
      keys.forEach((k, i) => {
        if (saved[i] === undefined) delete process.env[k];
        else process.env[k] = saved[i];
      });
    }
  });
});

describe("Ludo debug admin: match read", () => {
  it("returns the wire match state to an admin who holds no seat, without mutating anything", async () => {
    const { app, store } = harness();
    const matchId = await activeMatch(store);
    const before = JSON.stringify(store.snapshot("debug"));
    const response = await get(app, `/debug/admin/matches/${matchId}`, await token(ADMIN_UID));
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      match_state: { match_id: string; status: string; players: { subject: string }[] };
    };
    expect(body.match_state.match_id).toBe(matchId);
    expect(body.match_state.status).toBe("active");
    expect(body.match_state.players.map((p) => p.subject).sort()).toEqual(["alice", "bob"]);
    expect(JSON.stringify(store.snapshot("debug"))).toBe(before);
  });

  it("is repeatable and records no events", async () => {
    const { app, store } = harness();
    const matchId = await activeMatch(store);
    const adminToken = await token(ADMIN_UID);
    const first = await get(app, `/debug/admin/matches/${matchId}`, adminToken);
    const second = await get(app, `/debug/admin/matches/${matchId}`, adminToken);
    expect(await second.json()).toEqual(await first.json());
    expect(store.snapshot("debug").events.filter((e) => e.matchId === matchId)).toHaveLength(0);
  });

  it("is 401 without a token and 403 for a non-admin", async () => {
    const { app, store } = harness();
    const matchId = await activeMatch(store);
    expect((await get(app, `/debug/admin/matches/${matchId}`)).status).toBe(401);
    const forbidden = await get(app, `/debug/admin/matches/${matchId}`, await token(PLAYER_UID));
    expect(forbidden.status).toBe(403);
    expect(((await forbidden.json()) as { error: { code: string } }).error.code).toBe(
      "ludo_forbidden_role",
    );
  });

  it("is the plain 404 in production, 404 for an unknown match and 400 for a bad id", async () => {
    const { app, store } = harness();
    const prodMatchId = await activeMatch(store, "production");
    const adminToken = await token(ADMIN_UID);
    expect((await get(app, `/production/admin/matches/${prodMatchId}`, adminToken)).status).toBe(
      404,
    );
    expect((await get(app, "/debug/admin/matches/nope", adminToken)).status).toBe(404);
    expect((await get(app, "/debug/admin/matches/bad%20id", adminToken)).status).toBe(400);
  });

  it("logs a match_read line without secrets", async () => {
    const { app, store } = harness();
    const matchId = await activeMatch(store);
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const adminToken = await token(ADMIN_UID);
    await get(app, `/debug/admin/matches/${matchId}`, adminToken);
    const line = info.mock.calls.map((c) => String(c[0])).find((l) => l.includes("match_read"));
    expect(line).toBeDefined();
    expect(line).not.toContain(adminToken);
    expect(JSON.parse(line as string)).toMatchObject({
      event: "ludo_debug_admin_action",
      action: "match_read",
      uid: ADMIN_UID,
      matchId,
    });
  });
});

describe("Ludo debug admin: strict validation (400)", () => {
  async function expectBadRequest(
    path: string,
    options: { body?: unknown; rawBody?: string },
  ): Promise<void> {
    const { app } = harness();
    const response = await post(app, path, { token: await token(ADMIN_UID), ...options });
    expect(response.status).toBe(400);
    expect(((await response.json()) as { error: { code: string } }).error.code).toBe(
      "ludo_invalid_command",
    );
  }

  it.each([
    ["non-JSON body", { rawBody: "{not json" }],
    ["array body", { body: [6] }],
    ["missing values", { body: {} }],
    ["empty values", { body: { values: [] } }],
    ["die of 0", { body: { values: [0] } }],
    ["die of 7", { body: { values: [7] } }],
    ["fractional die", { body: { values: [2.5] } }],
    ["string die", { body: { values: ["6"] } }],
    ["more than 20 values", { body: { values: new Array(21).fill(3) } }],
    ["unknown field", { body: { values: [6], extra: true } }],
  ])("dice: %s", async (_name, options) => {
    await expectBadRequest("/debug/admin/matches/some-match/dice", options);
  });

  it.each([
    ["non-JSON body", { rawBody: "nope" }],
    ["missing subject", { body: { coins: 5 } }],
    ["blank subject", { body: { subject: "", coins: 5 } }],
    ["numeric subject", { body: { subject: 12, coins: 5 } }],
    ["neither coins nor diamonds", { body: { subject: "p" } }],
    ["negative coins", { body: { subject: "p", coins: -1 } }],
    ["fractional coins", { body: { subject: "p", coins: 1.5 } }],
    ["too many coins", { body: { subject: "p", coins: 1_000_001 } }],
    ["too many diamonds", { body: { subject: "p", diamonds: 100_001 } }],
    ["string diamonds", { body: { subject: "p", diamonds: "5" } }],
    ["unknown field", { body: { subject: "p", coins: 5, gems: 1 } }],
  ])("grant: %s", async (_name, options) => {
    await expectBadRequest("/debug/admin/wallet/grant", options);
  });

  it("accepts the documented maxima", async () => {
    const { app } = harness();
    const response = await post(app, "/debug/admin/wallet/grant", {
      token: await token(ADMIN_UID),
      body: { subject: "p", coins: 1_000_000, diamonds: 100_000 },
    });
    expect(response.status).toBe(200);
  });

  it("rejects a malformed match id", async () => {
    await expectBadRequest(`/debug/admin/matches/${"x".repeat(65)}/dice`, {
      body: { values: [6] },
    });
  });

  it("caps the total queued length per match", async () => {
    const { app, store } = harness();
    const matchId = await activeMatch(store);
    const adminToken = await token(ADMIN_UID);
    for (let i = 0; i < 5; i++) {
      const ok = await post(app, `/debug/admin/matches/${matchId}/dice`, {
        token: adminToken,
        body: { values: new Array(20).fill(4) },
      });
      expect(ok.status).toBe(200);
    }
    const over = await post(app, `/debug/admin/matches/${matchId}/dice`, {
      token: adminToken,
      body: { values: [4] },
    });
    expect(over.status).toBe(400);
  });
});

describe("FirebaseClaimAdminAuthorizer", () => {
  afterEach(() => {
    delete process.env.ADMIN_UIDS;
  });

  it("accepts an ADMIN_UIDS allowlisted uid without any Firebase lookup", async () => {
    process.env.ADMIN_UIDS = " other , allowed-uid ";
    const lookupClaims = vi.fn(async () => null);
    const authorizerUnderTest = new FirebaseClaimAdminAuthorizer({ lookupClaims });
    expect(await authorizerUnderTest.isAdmin("allowed-uid")).toBe(true);
    expect(await authorizerUnderTest.isAdmin("nobody")).toBe(false);
    expect(lookupClaims).toHaveBeenCalledTimes(1); // only for "nobody"
  });

  it("accepts the scoped ludo_debug_admin === true claim", async () => {
    expect(LUDO_DEBUG_ADMIN_CLAIM).toBe("ludo_debug_admin");
    const claims: Record<string, Record<string, unknown>> = {
      a: { ludo_debug_admin: true },
      b: { ludo_debug_admin: "true" },
      c: { ludo_debug_admin: false },
      d: { ludoDebugAdmin: true },
    };
    const authorizerUnderTest = new FirebaseClaimAdminAuthorizer({
      lookupClaims: async (uid) => claims[uid] ?? null,
    });
    expect(await authorizerUnderTest.isAdmin("a")).toBe(true);
    expect(await authorizerUnderTest.isAdmin("b")).toBe(false);
    expect(await authorizerUnderTest.isAdmin("c")).toBe(false);
    expect(await authorizerUnderTest.isAdmin("d")).toBe(false);
  });

  it("also accepts platform admins (admin === true) and rejects everyone else", async () => {
    const claims: Record<string, Record<string, unknown>> = {
      a: { admin: true },
      b: { admin: "true" },
      c: {},
      d: { admin: false },
    };
    const authorizerUnderTest = new FirebaseClaimAdminAuthorizer({
      lookupClaims: async (uid) => claims[uid] ?? null,
    });
    expect(await authorizerUnderTest.isAdmin("a")).toBe(true);
    expect(await authorizerUnderTest.isAdmin("b")).toBe(false);
    expect(await authorizerUnderTest.isAdmin("c")).toBe(false);
    expect(await authorizerUnderTest.isAdmin("d")).toBe(false);
    expect(await authorizerUnderTest.isAdmin("unknown")).toBe(false);
  });

  it("caches a lookup for at most 60 seconds", async () => {
    let now = 1_000_000;
    let admin = true;
    const lookupClaims = vi.fn(async () => ({ admin }));
    const authorizerUnderTest = new FirebaseClaimAdminAuthorizer({
      lookupClaims,
      now: () => now,
      ttlMs: 10 * LUDO_ADMIN_CLAIM_CACHE_TTL_MS, // clamped down to 60s
    });
    expect(await authorizerUnderTest.isAdmin("u")).toBe(true);
    admin = false;
    now += LUDO_ADMIN_CLAIM_CACHE_TTL_MS - 1;
    expect(await authorizerUnderTest.isAdmin("u")).toBe(true); // still cached
    expect(lookupClaims).toHaveBeenCalledTimes(1);
    now += 2;
    expect(await authorizerUnderTest.isAdmin("u")).toBe(false); // refreshed
    expect(lookupClaims).toHaveBeenCalledTimes(2);
  });

  it("fails closed on a lookup error and does not cache the failure", async () => {
    let fail = true;
    const lookupClaims = vi.fn(async () => {
      if (fail) throw new Error("firebase down");
      return { admin: true };
    });
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const authorizerUnderTest = new FirebaseClaimAdminAuthorizer({ lookupClaims });
    expect(await authorizerUnderTest.isAdmin("u")).toBe(false);
    fail = false;
    expect(await authorizerUnderTest.isAdmin("u")).toBe(true);
  });
});
