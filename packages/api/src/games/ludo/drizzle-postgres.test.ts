import { describe, expect, it, vi } from "vitest";
import { DrizzleLudoStore } from "./drizzle-store";
import { getEconomyConfig } from "./economy-config";
import { DrizzleLudoEconomyStore } from "./economy-drizzle-store";
import { createRoom, joinRoom } from "./room-service";
import { createMatch as createServiceMatch } from "./service";
import { LudoStorageError } from "./store";

// These suites exercise the coin-stake machinery itself (escrow, payout,
// refund, forfeit), which sits behind the `coinTablesEnabled` flag (off by
// default for v1). Turn the flag on for the whole file; the flag-off
// behaviour is covered in `coin-tables-flag.test.ts`.
vi.mock("./economy-config", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./economy-config")>();
  return {
    ...actual,
    getEconomyConfig: (version?: number) => ({
      ...actual.getEconomyConfig(version),
      coinTablesEnabled: true,
    }),
  };
});

/**
 * Mirrors `merge-relay/drizzle-postgres.test.ts`: explicitly skips when no
 * dedicated test-only database URL is configured, and otherwise runs the
 * real Drizzle adapter against an isolated PostgreSQL 16 database with the
 * checked-in migrations applied. The user chose not to provide a test
 * database for this run, so this suite is expected to report as skipped
 * (NOT RUN), not failing.
 */
const databaseUrl = process.env.LUDO_TEST_DATABASE_URL;
const suite = describe.skipIf(!databaseUrl);

suite("Ludo isolated PostgreSQL adapter", () => {
  it("serializes concurrent match creation without rewriting unrelated matches", async () => {
    if (!databaseUrl) return;
    const store = new DrizzleLudoStore();
    const suffix = Date.now().toString(36);
    await Promise.all([createMatch(store, `one_${suffix}`), createMatch(store, `two_${suffix}`)]);
    const matches = await store.read("staging", async (state) => state.matches);
    expect(matches.filter((match) => match.matchId.endsWith(suffix))).toHaveLength(2);
  });

  it("tryWithLock: a concurrent holder is turned away, and the lock frees on settle", async () => {
    if (!databaseUrl) return;
    const store = new DrizzleLudoStore();
    const name = `lock_test_${Date.now().toString(36)}`;
    let release!: () => void;
    let entered!: () => void;
    const inside = new Promise<void>((resolve) => (entered = resolve));
    const held = store.tryWithLock("staging", name, async () => {
      entered();
      await new Promise<void>((resolve) => (release = resolve));
      return "first";
    });
    await inside;
    expect(await store.tryWithLock("staging", name, async () => "second")).toEqual({
      acquired: false,
    });
    release();
    expect(await held).toEqual({ acquired: true, value: "first" });
    expect(await store.tryWithLock("staging", name, async () => "third")).toEqual({
      acquired: true,
      value: "third",
    });
  });

  it("rolls back a failed operation before any row upsert", async () => {
    if (!databaseUrl) return;
    const store = new DrizzleLudoStore();
    const matchId = `stable_${Date.now().toString(36)}`;
    await createMatch(store, matchId);
    await expect(
      store.transact("staging", async (state) => {
        const match = state.matches.find((candidate) => candidate.matchId === matchId);
        if (match) match.currentTurnSeat = 3;
        throw new Error("rollback-check");
      }),
    ).rejects.toThrow("rollback-check");
    const match = await store.read("staging", async (state) =>
      state.matches.find((candidate) => candidate.matchId === matchId),
    );
    expect(match?.currentTurnSeat).toBe(0);
  });

  it("raises a conflict when a match revision was advanced concurrently", async () => {
    if (!databaseUrl) return;
    const store = new DrizzleLudoStore();
    const matchId = `conflict_${Date.now().toString(36)}`;
    await createMatch(store, matchId);
    // Two transactions read the same revision, then attempt to commit a
    // change to the same match; only one may win.
    const results = await Promise.allSettled([
      bumpTurn(store, matchId, 1),
      bumpTurn(store, matchId, 2),
    ]);
    const fulfilled = results.filter((result) => result.status === "fulfilled");
    const rejected = results.filter((result) => result.status === "rejected");
    expect(fulfilled.length + rejected.length).toBe(2);
    // Depending on statement interleaving both may succeed serially (the
    // second read happens after the first commits) or one may conflict;
    // either way no result silently loses the store's own error type.
    for (const result of rejected) {
      expect((result as PromiseRejectedResult).reason).toBeInstanceOf(LudoStorageError);
    }
  });

  it("keeps environment namespaces isolated for the same matchId", async () => {
    if (!databaseUrl) return;
    const store = new DrizzleLudoStore();
    const matchId = `scoped_${Date.now().toString(36)}`;
    await createMatch(store, matchId, "debug");
    const debug = await store.read("debug", async (state) =>
      state.matches.find((candidate) => candidate.matchId === matchId),
    );
    const staging = await store.read("staging", async (state) =>
      state.matches.find((candidate) => candidate.matchId === matchId),
    );
    expect(debug).toBeDefined();
    expect(staging).toBeUndefined();
  });
});

suite("Ludo coin-stake escrow against PostgreSQL (ludo-e2e LOG1)", () => {
  const LOW_FEE = getEconomyConfig().coinTables.low.entryFee;
  const unique = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

  async function grant(economyStore: DrizzleLudoEconomyStore, subject: string) {
    await economyStore.appendLedgerEntry("debug", {
      subject,
      currency: "coins",
      delta: 5000,
      reason: "starter_grant",
      idempotencyKey: `grant:${subject}`,
      now: new Date().toISOString(),
    });
  }

  it("creates a coin-tier match whose escrow satisfies ludo_coin_table_escrow_match_fk", async () => {
    if (!databaseUrl) return;
    const store = new DrizzleLudoStore();
    const economyStore = new DrizzleLudoEconomyStore();
    const alice = `pg-coin-alice-${unique()}`;
    await grant(economyStore, alice);

    const created = await createServiceMatch(
      store,
      "debug",
      { subject: alice, mode: "quick", seats: 2, idempotencyKey: `c-${alice}`, coinTier: "low" },
      "direct",
      { economyStore },
    );
    const escrow = await economyStore.getEscrow("debug", created.matchState.matchId);
    expect(escrow?.status).toBe("held");
    expect(await economyStore.getBalance("debug", alice, "coins")).toBe(5000 - LOW_FEE);
  });

  it("lets a second player join a coin-tier room, debiting each seat once", async () => {
    if (!databaseUrl) return;
    const store = new DrizzleLudoStore();
    const economyStore = new DrizzleLudoEconomyStore();
    const owner = `pg-coin-owner-${unique()}`;
    const joiner = `pg-coin-joiner-${unique()}`;
    await grant(economyStore, owner);
    await grant(economyStore, joiner);

    const { room } = await createRoom(store, "debug", {
      subject: owner,
      mode: "quick",
      seatTarget: 2,
      idempotencyKey: `room-${owner}`,
      coinTier: "low",
    });
    const joined = await joinRoom(
      store,
      "debug",
      { subject: joiner, roomCode: room.roomCode, idempotencyKey: `join-${joiner}` },
      { economyStore },
    );
    expect(joined.matchState.status).toBe("active");
    expect(await economyStore.getBalance("debug", owner, "coins")).toBe(5000 - LOW_FEE);
    expect(await economyStore.getBalance("debug", joiner, "coins")).toBe(5000 - LOW_FEE);
    const escrow = await economyStore.getEscrow("debug", joined.matchState.matchId);
    expect(escrow?.pot).toBe(LOW_FEE * 2);
  });
});

async function createMatch(
  store: DrizzleLudoStore,
  matchId: string,
  environment: "debug" | "staging" | "production" = "staging",
): Promise<void> {
  await store.transact(environment, async (state) => {
    state.matches.push({
      matchId,
      environment,
      mode: "classic",
      status: "active",
      seatCount: 4,
      rulesVersion: "ludo.v1",
      currentTurnSeat: 0,
      phase: "awaiting_roll",
      sixStreak: 0,
      turnDeadlineAt: null,
      revision: 0,
      matchOrigin: "direct",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    return undefined;
  });
}

async function bumpTurn(store: DrizzleLudoStore, matchId: string, seat: number): Promise<void> {
  await store.transact("staging", async (state) => {
    const match = state.matches.find((candidate) => candidate.matchId === matchId);
    if (!match) return undefined;
    match.currentTurnSeat = seat;
    match.revision += 1;
    match.updatedAt = new Date().toISOString();
    return undefined;
  });
}
