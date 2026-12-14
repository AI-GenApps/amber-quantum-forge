/// The `coinTablesEnabled` feature flag (owner decision 2026-12-14): with the
/// flag off (the v1 default) no coins can ever be staked on a match. Every
/// coin-tier request is rejected with `ludo_coin_tables_disabled` before
/// anything is created or debited, while free play is untouched. The
/// settlement code is exercised (flag on) by `coin-tables.test.ts`.
import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { EnvironmentGameTokenVerifier, signGameToken } from "../tokens";
import { getEconomyConfig, LUDO_ECONOMY_CONFIG_V1 } from "./economy-config";
import { InMemoryLudoEconomyStore } from "./economy-store";
import { LudoCoinTablesDisabledError } from "./errors";
import { createTicket, getTicket, sweepMatchmaking } from "./matchmaking-service";
import { InMemoryLudoStore } from "./memory-store";
import { createRoom, joinRoom } from "./room-service";
import { createLudoRoutes } from "./routes";
import { createMatch, joinMatch } from "./service";

const ENV = "debug" as const;
const ENABLED = { ...getEconomyConfig(), coinTablesEnabled: true };
const FEE = getEconomyConfig().coinTables.low.entryFee;

async function fund(economyStore: InMemoryLudoEconomyStore, subject: string, coins = FEE * 3) {
  await economyStore.appendLedgerEntry(ENV, {
    subject,
    currency: "coins",
    delta: coins,
    reason: "starter_grant",
    idempotencyKey: `fund:${subject}`,
    now: new Date().toISOString(),
  });
}

const balance = (economyStore: InMemoryLudoEconomyStore, subject: string) =>
  economyStore.getBalance(ENV, subject, "coins");

describe("coinTablesEnabled flag", () => {
  it("defaults to false in the shipped economy config", () => {
    expect(LUDO_ECONOMY_CONFIG_V1.coinTablesEnabled).toBe(false);
    expect(getEconomyConfig().coinTablesEnabled).toBe(false);
  });

  it("rejects creating a coin-tier match and debits nothing", async () => {
    const store = new InMemoryLudoStore();
    const economyStore = new InMemoryLudoEconomyStore();
    await fund(economyStore, "host");
    await expect(
      createMatch(
        store,
        ENV,
        { subject: "host", mode: "quick", seats: 2, idempotencyKey: "k", coinTier: "low" },
        "direct",
        { economyStore },
      ),
    ).rejects.toBeInstanceOf(LudoCoinTablesDisabledError);
    expect(await balance(economyStore, "host")).toBe(FEE * 3);
    expect(store.snapshot(ENV).matches).toHaveLength(0);
  });

  it("still creates and joins a free-play match", async () => {
    const store = new InMemoryLudoStore();
    const economyStore = new InMemoryLudoEconomyStore();
    await fund(economyStore, "host");
    await fund(economyStore, "guest");
    const created = await createMatch(
      store,
      ENV,
      { subject: "host", mode: "quick", seats: 2, idempotencyKey: "free" },
      "direct",
      { economyStore },
    );
    const joined = await joinMatch(
      store,
      ENV,
      { subject: "guest", matchId: created.matchState.matchId, idempotencyKey: "free-join" },
      { economyStore },
    );
    expect(joined.matchState.status).toBe("active");
    expect(await balance(economyStore, "host")).toBe(FEE * 3);
    expect(await balance(economyStore, "guest")).toBe(FEE * 3);
  });

  it("rejects creating a coin-tier room, but creates a free room", async () => {
    const store = new InMemoryLudoStore();
    await expect(
      createRoom(store, ENV, {
        subject: "host",
        mode: "quick",
        seatTarget: 2,
        idempotencyKey: "r1",
        coinTier: "low",
      }),
    ).rejects.toBeInstanceOf(LudoCoinTablesDisabledError);
    expect(store.snapshot(ENV).rooms).toHaveLength(0);

    const free = await createRoom(store, ENV, {
      subject: "host",
      mode: "quick",
      seatTarget: 2,
      idempotencyKey: "r2",
    });
    expect(free.room.roomCode).toHaveLength(6);
  });

  it("rejects a coin-tier matchmaking ticket, but queues a free one", async () => {
    const store = new InMemoryLudoStore();
    await expect(
      createTicket(store, ENV, {
        subject: "alice",
        mode: "quick",
        seatTarget: 2,
        idempotencyKey: "t1",
        coinTier: "mid",
      }),
    ).rejects.toBeInstanceOf(LudoCoinTablesDisabledError);
    expect(store.snapshot(ENV).matchmakingTickets).toHaveLength(0);

    const free = await createTicket(store, ENV, {
      subject: "alice",
      mode: "quick",
      seatTarget: 2,
      idempotencyKey: "t2",
    });
    expect(free.ticket.status).toBe("searching");
  });

  it("refuses to debit an entry fee when joining a room created while the flag was on", async () => {
    const store = new InMemoryLudoStore();
    const economyStore = new InMemoryLudoEconomyStore();
    await fund(economyStore, "host");
    await fund(economyStore, "guest");
    const { room } = await createRoom(
      store,
      ENV,
      { subject: "host", mode: "quick", seatTarget: 2, idempotencyKey: "r", coinTier: "low" },
      { economyConfig: ENABLED },
    );
    // Flag now off (default config): the join must not create the match or debit anyone.
    await expect(
      joinRoom(
        store,
        ENV,
        { subject: "guest", roomCode: room.roomCode, idempotencyKey: "j" },
        { economyStore },
      ),
    ).rejects.toBeInstanceOf(LudoCoinTablesDisabledError);
    expect(await balance(economyStore, "host")).toBe(FEE * 3);
    expect(await balance(economyStore, "guest")).toBe(FEE * 3);
    expect(store.snapshot(ENV).matches).toHaveLength(0);
  });

  it("refuses to debit an entry fee when joining a held coin match with the flag off", async () => {
    const store = new InMemoryLudoStore();
    const economyStore = new InMemoryLudoEconomyStore();
    await fund(economyStore, "host");
    await fund(economyStore, "guest");
    const created = await createMatch(
      store,
      ENV,
      { subject: "host", mode: "quick", seats: 2, idempotencyKey: "c", coinTier: "low" },
      "direct",
      { economyStore, economyConfig: ENABLED },
    );
    await expect(
      joinMatch(
        store,
        ENV,
        { subject: "guest", matchId: created.matchState.matchId, idempotencyKey: "j" },
        { economyStore },
      ),
    ).rejects.toBeInstanceOf(LudoCoinTablesDisabledError);
    expect(await balance(economyStore, "guest")).toBe(FEE * 3);
  });

  it("keeps a seated player's duplicate join retry idempotent with the flag off, while new joins stay blocked", async () => {
    const store = new InMemoryLudoStore();
    const economyStore = new InMemoryLudoEconomyStore();
    for (const subject of ["host", "g1", "g2"]) await fund(economyStore, subject);
    const created = await createMatch(
      store,
      ENV,
      { subject: "host", mode: "quick", seats: 4, idempotencyKey: "c", coinTier: "low" },
      "direct",
      { economyStore, economyConfig: ENABLED },
    );
    const matchId = created.matchState.matchId;
    await joinMatch(
      store,
      ENV,
      { subject: "g1", matchId, idempotencyKey: "j1" },
      { economyStore, economyConfig: ENABLED },
    );
    const g1Balance = await balance(economyStore, "g1");
    expect(g1Balance).toBeLessThan(FEE * 3);

    // Flag now off (default config): g1's duplicate retry replays, debiting nothing...
    const retried = await joinMatch(
      store,
      ENV,
      { subject: "g1", matchId, idempotencyKey: "j1" },
      { economyStore },
    );
    expect(retried.matchState.matchId).toBe(matchId);
    expect(await balance(economyStore, "g1")).toBe(g1Balance);

    // ...while a brand-new join (a new debit) is still refused.
    await expect(
      joinMatch(store, ENV, { subject: "g2", matchId, idempotencyKey: "j2" }, { economyStore }),
    ).rejects.toBeInstanceOf(LudoCoinTablesDisabledError);
    expect(await balance(economyStore, "g2")).toBe(FEE * 3);
  });

  it("retires a lone coin-tier ticket (no full group) when the flag is off, leaving free tickets searching", async () => {
    const store = new InMemoryLudoStore();
    const economyStore = new InMemoryLudoEconomyStore();
    await fund(economyStore, "solo");
    const coin = await createTicket(
      store,
      ENV,
      { subject: "solo", mode: "quick", seatTarget: 2, idempotencyKey: "tc", coinTier: "low" },
      { economyConfig: ENABLED },
    );
    const free = await createTicket(store, ENV, {
      subject: "freebie",
      mode: "quick",
      seatTarget: 4,
      idempotencyKey: "tf",
    });
    const result = await sweepMatchmaking(store, ENV, undefined, { economyStore });
    expect(result.matched).toBe(0);
    expect(result.botFilled).toBe(0);
    expect((await getTicket(store, ENV, "solo", coin.ticket.ticketId)).ticket.status).toBe(
      "expired",
    );
    expect((await getTicket(store, ENV, "freebie", free.ticket.ticketId)).ticket.status).toBe(
      "searching",
    );
    expect(await balance(economyStore, "solo")).toBe(FEE * 3);
    expect(store.snapshot(ENV).matches).toHaveLength(0);
  });

  it("retires a stale coin-tier ticket instead of pairing it when the flag is off", async () => {
    const store = new InMemoryLudoStore();
    const economyStore = new InMemoryLudoEconomyStore();
    for (const subject of ["a", "b"]) {
      await fund(economyStore, subject);
      await createTicket(
        store,
        ENV,
        { subject, mode: "quick", seatTarget: 2, idempotencyKey: `t-${subject}`, coinTier: "low" },
        { economyConfig: ENABLED },
      );
    }
    const result = await sweepMatchmaking(store, ENV, undefined, { economyStore });
    expect(result.matched).toBe(0);
    expect(store.snapshot(ENV).matches).toHaveLength(0);
    expect(await balance(economyStore, "a")).toBe(FEE * 3);
    expect(await balance(economyStore, "b")).toBe(FEE * 3);
    expect(
      store.snapshot(ENV).matchmakingTickets.every((ticket) => ticket.status !== "searching"),
    ).toBe(true);
  });
});

describe("coinTablesEnabled flag over HTTP", () => {
  const SECRET = "ludo-coin-flag-test-secret-with-32plus-characters";
  const ISSUER = "https://issuer.test/games";
  const AUDIENCE = "ludo-api-test";

  async function harness() {
    process.env.GAME_TOKEN_SECRET_LUDO_DEBUG = SECRET;
    process.env.GAME_TOKEN_ISSUER = ISSUER;
    process.env.GAME_TOKEN_AUDIENCE = AUDIENCE;
    const token = await signGameToken(
      { appId: "ludo", environment: "debug", secret: SECRET, issuer: ISSUER, audience: AUDIENCE },
      { subject: "http-player", role: "player" },
      300,
    );
    const economyStore = new InMemoryLudoEconomyStore();
    await fund(economyStore, "http-player");
    const app = new Hono();
    app.route(
      "/games/ludo",
      createLudoRoutes({
        signSessionToken: async () => "unused",
        verifyGameToken: new EnvironmentGameTokenVerifier(),
        store: new InMemoryLudoStore(),
        economyStore,
      }),
    );
    const post = (path: string, body: unknown) =>
      app.request(`/games/ludo/debug/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
    return { post, economyStore, app, token };
  }

  it("answers 403 ludo_coin_tables_disabled for coin-tier match, room and ticket requests", async () => {
    const { post, economyStore } = await harness();
    const cases: Array<[string, unknown]> = [
      [
        "matches",
        { type: "create_match", mode: "quick", seats: 2, idempotency_key: "m", coin_tier: "low" },
      ],
      ["rooms", { mode: "quick", seat_target: 2, idempotency_key: "r", coin_tier: "high" }],
      [
        "matchmaking/tickets",
        { mode: "quick", seat_target: 2, idempotency_key: "t", coin_tier: "mid" },
      ],
    ];
    for (const [path, body] of cases) {
      const response = await post(path, body);
      expect(response.status, path).toBe(403);
      expect((await response.json()).error.code, path).toBe("ludo_coin_tables_disabled");
    }
    expect(await balance(economyStore, "http-player")).toBe(FEE * 3);
  });

  it("keeps free-play rooms and tickets working and advertises the flag as off", async () => {
    const { post, app, token } = await harness();
    const room = await post("rooms", { mode: "quick", seat_target: 2, idempotency_key: "r" });
    expect(room.status).toBe(201);
    const ticket = await post("matchmaking/tickets", {
      mode: "quick",
      seat_target: 2,
      idempotency_key: "t",
    });
    expect(ticket.status).toBe(201);
    const wallet = await app.request("/games/ludo/debug/wallet", {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect((await wallet.json()).coin_tables_enabled).toBe(false);
  });
});
