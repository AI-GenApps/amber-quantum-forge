import { Hono } from "hono";
import { describe, expect, it, vi } from "vitest";
import { signAccessToken } from "../../lib/jwt";
import { EnvironmentGameTokenVerifier } from "../tokens";
import type { LudoAdminAuthorizer } from "./admin-auth";
import { LUDO_BOT_MAX_THINK_MS } from "./bot-mover";
import { FunctionDiceSource } from "./dice";
import { DrizzleLudoStore } from "./drizzle-store";
import { DrizzleLudoEconomyStore } from "./economy-drizzle-store";
import { InMemoryMatchViewPublisher } from "./match-view-publisher";
import { createLudoRoutes } from "./routes";
import { createMatch, getMatchState, joinMatch, processCommand } from "./service";

/**
 * Ludo M2b (admin endpoints, scripted dice, server-side bot mover) against a
 * REAL PostgreSQL through `DrizzleLudoStore`, i.e. including the
 * `ludo_debug_dice` table from migration 0012. Gated exactly like
 * `drizzle-postgres.test.ts`: it only runs when a dedicated test-only database
 * is configured through `LUDO_TEST_DATABASE_URL` (all checked-in migrations
 * applied, including `0012`), and reports as skipped (NOT RUN) otherwise.
 */
const databaseUrl = process.env.LUDO_TEST_DATABASE_URL;
const suite = describe.skipIf(!databaseUrl);

const ADMIN_UID = "m2b-admin";
const authorizer: LudoAdminAuthorizer = { isAdmin: async (uid) => uid === ADMIN_UID };
const unique = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

async function adminToken(): Promise<string> {
  return signAccessToken({
    sub: ADMIN_UID,
    uid: ADMIN_UID,
    email: "x@example.test",
    emailVerified: true,
    provider: "google.com",
    admin: false,
  });
}

function harness() {
  const store = new DrizzleLudoStore();
  const economyStore = new DrizzleLudoEconomyStore();
  const app = new Hono();
  app.route(
    "/games/ludo",
    createLudoRoutes({
      signSessionToken: async () => "unused",
      verifyGameToken: new EnvironmentGameTokenVerifier(),
      store,
      economyStore,
      matchViewPublisher: new InMemoryMatchViewPublisher(),
      adminAuthorizer: authorizer,
    }),
  );
  return { app, store, economyStore };
}

async function adminPost(app: Hono, path: string, body: unknown): Promise<Response> {
  return app.request(`/games/ludo${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${await adminToken()}` },
    body: JSON.stringify(body),
  });
}

async function activeMatch(
  store: DrizzleLudoStore,
  suffix: string,
  options: { bot?: boolean } = {},
): Promise<{ matchId: string; alice: string; other: string }> {
  const alice = `alice-${suffix}`;
  const other = options.bot ? `bot:${suffix}` : `bob-${suffix}`;
  const created = await createMatch(
    store,
    "debug",
    { subject: alice, mode: "classic", seats: 2, idempotencyKey: `c-${suffix}` },
    options.bot ? "matchmaking" : "direct",
  );
  const matchId = created.matchState.matchId;
  await joinMatch(store, "debug", {
    subject: other,
    matchId,
    idempotencyKey: `j-${suffix}`,
    bot: options.bot ? { difficulty: "medium" } : undefined,
  });
  return { matchId, alice, other };
}

suite("Ludo M2b on the Drizzle store (ludo_debug_dice, admin routes, bot mover)", () => {
  it("persists queued dice in ludo_debug_dice and consumes them FIFO inside roll_dice", async () => {
    vi.spyOn(console, "info").mockImplementation(() => undefined);
    const { app, store } = harness();
    const suffix = unique();
    const { matchId, alice } = await activeMatch(store, suffix);

    const queued = await adminPost(app, `/debug/admin/matches/${matchId}/dice`, {
      values: [6, 3],
    });
    expect(queued.status).toBe(200);
    expect(await queued.json()).toEqual({ match_id: matchId, queued: 2, queue: [6, 3] });
    const persisted = await store.read("debug", async (state) =>
      (state.debugDice ?? []).find((row) => row.matchId === matchId),
    );
    expect(persisted?.values).toEqual([6, 3]);

    const fallback = { diceSource: new FunctionDiceSource(() => 2) };
    const rolled = await processCommand(
      store,
      "debug",
      alice,
      { type: "roll_dice", matchId, idempotencyKey: `r1-${suffix}` },
      fallback,
    );
    expect(rolled.matchState.currentRoll).toBe(6);
    await processCommand(
      store,
      "debug",
      alice,
      { type: "move_token", matchId, tokenId: 0, idempotencyKey: `m1-${suffix}` },
      fallback,
    );
    const second = await processCommand(
      store,
      "debug",
      alice,
      { type: "roll_dice", matchId, idempotencyKey: `r2-${suffix}` },
      fallback,
    );
    expect(second.matchState.currentRoll).toBe(3);
    const left = await store.read("debug", async (state) =>
      (state.debugDice ?? []).find((row) => row.matchId === matchId),
    );
    expect(left?.values ?? []).toEqual([]);
  });

  it("404s the admin surface for production and never writes a production dice row", async () => {
    const { app, store } = harness();
    const response = await adminPost(app, "/production/admin/matches/abc/dice", { values: [6] });
    expect(response.status).toBe(404);
    const rows = await store.read("production", async (state) => state.debugDice ?? []);
    expect(rows).toEqual([]);
  });

  it("forces a turn timeout (expire-turn) and grants wallet coins through the Drizzle economy store", async () => {
    vi.spyOn(console, "info").mockImplementation(() => undefined);
    const { app, store, economyStore } = harness();
    const suffix = unique();
    const { matchId } = await activeMatch(store, suffix);

    const expired = await adminPost(app, `/debug/admin/matches/${matchId}/expire-turn`, {});
    expect(expired.status).toBe(200);
    const body = (await expired.json()) as { match_state: { current_player_index: number } };
    expect(body.match_state.current_player_index).toBe(1);

    const subject = `grantee-${suffix}`;
    const granted = await adminPost(app, "/debug/admin/wallet/grant", { subject, coins: 250 });
    expect(granted.status).toBe(200);
    expect(await economyStore.getBalance("debug", subject, "coins")).toBe(250);
  });

  it("plays a due bot turn on a plain read of a real database", async () => {
    const store = new DrizzleLudoStore();
    const suffix = unique();
    const { matchId, alice } = await activeMatch(store, suffix, { bot: true });
    const diceSource = new FunctionDiceSource(() => 1);
    // alice rolls a 1 (no legal move -> turn passes to the bot).
    await processCommand(
      store,
      "debug",
      alice,
      { type: "roll_dice", matchId, idempotencyKey: `r-${suffix}` },
      { diceSource },
    );
    // Pretend the bot's turn began well over the think delay ago.
    await store.transact("debug", async (state) => {
      const row = state.matches.find((m) => m.matchId === matchId);
      if (row) row.updatedAt = new Date(Date.now() - LUDO_BOT_MAX_THINK_MS - 5_000).toISOString();
    });
    const { matchState } = await getMatchState(store, "debug", alice, matchId, { diceSource });
    expect(matchState.currentPlayerIndex).toBe(0);
    const events = await store.read("debug", async (state) =>
      state.events.filter((e) => e.matchId === matchId).map((e) => e.eventType),
    );
    expect(events).toEqual(["dice_rolled", "turn_forfeited", "dice_rolled", "turn_forfeited"]);
  });
});
