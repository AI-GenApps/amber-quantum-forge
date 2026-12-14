/// Coin-table re-join after a refunded join (ludo-e2e/M3 review): a join that
/// fails after its entry debit is refunded under that attempt's rollback key,
/// so a later join must be charged again under a new attempt key instead of
/// replaying the refunded entry and seating the player for free.
import { describe, expect, it, vi } from "vitest";
import { coinEntryKey, coinEntryRollbackKey } from "./coin-stake";
import type { LudoEnvironment } from "./contracts";
import { getEconomyConfig } from "./economy-config";
import { InMemoryLudoEconomyStore } from "./economy-store";
import { InMemoryLudoStore } from "./memory-store";
import { createMatch, joinMatch, sweepTimeouts } from "./service";
import { type LudoLockResult, type LudoState, LudoStorageError, type LudoStore } from "./store";
import { LUDO_FORFEIT_MISS_THRESHOLD } from "./timeout";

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

const ENVIRONMENT: LudoEnvironment = "debug";
const FEE = getEconomyConfig().coinTables.low.entryFee;

async function grant(economyStore: InMemoryLudoEconomyStore, subject: string, amount: number) {
  await economyStore.appendLedgerEntry(ENVIRONMENT, {
    subject,
    currency: "coins",
    delta: amount,
    reason: "starter_grant",
    idempotencyKey: `starter:${subject}`,
    now: new Date().toISOString(),
  });
}

const balanceOf = (economyStore: InMemoryLudoEconomyStore, subject: string) =>
  economyStore.getBalance(ENVIRONMENT, subject, "coins");

const ledgerOf = (economyStore: InMemoryLudoEconomyStore, subject: string) =>
  economyStore.listWalletTransactions(ENVIRONMENT, subject, "coins");

/** Net coins `subject` has paid into `matchId` (entries minus refunds). */
async function netPaid(
  economyStore: InMemoryLudoEconomyStore,
  subject: string,
  matchId: string,
): Promise<number> {
  const rows = (await ledgerOf(economyStore, subject)).filter((t) => t.sourceRef === matchId);
  return rows.reduce((sum, t) => sum - t.delta, 0);
}

/** A store whose next `failures` `transact`s throw a non-conflict storage
 * error (so `joinMatch` does not retry them) without touching the store. */
function failingStore(inner: InMemoryLudoStore, failures: number): LudoStore {
  let remaining = failures;
  return {
    read: <T>(env: LudoEnvironment, op: (state: LudoState) => Promise<T>) => inner.read(env, op),
    transact: async <T>(env: LudoEnvironment, op: (state: LudoState) => Promise<T>) => {
      if (remaining <= 0) return inner.transact(env, op);
      remaining -= 1;
      throw new LudoStorageError("injected join failure");
    },
    tryWithLock: <T>(env: LudoEnvironment, name: string, op: () => Promise<T>) =>
      inner.tryWithLock(env, name, op) as Promise<LudoLockResult<T>>,
  };
}

async function waitingCoinMatch(
  store: InMemoryLudoStore,
  economyStore: InMemoryLudoEconomyStore,
): Promise<string> {
  await grant(economyStore, "host", FEE);
  await grant(economyStore, "guest", FEE);
  const created = await createMatch(
    store,
    ENVIRONMENT,
    { subject: "host", mode: "quick", seats: 2, idempotencyKey: "host-create", coinTier: "low" },
    "direct",
    { economyStore },
  );
  return created.matchState.matchId;
}

const isSeated = (store: InMemoryLudoStore, matchId: string, subject: string) =>
  store.snapshot(ENVIRONMENT).players.some((p) => p.matchId === matchId && p.subject === subject);

/** Fails `failures` joins in a row (each refunded), then joins for real. */
async function joinAfterRefunds(
  store: InMemoryLudoStore,
  economyStore: InMemoryLudoEconomyStore,
  matchId: string,
  failures: number,
): Promise<void> {
  const input = { subject: "guest", matchId, idempotencyKey: "guest-join" };
  for (let i = 0; i < failures; i++) {
    await expect(
      joinMatch(failingStore(store, 1), ENVIRONMENT, input, { economyStore }),
    ).rejects.toBeInstanceOf(LudoStorageError);
    expect(await balanceOf(economyStore, "guest")).toBe(FEE);
    expect(isSeated(store, matchId, "guest")).toBe(false);
  }
  const joined = await joinMatch(store, ENVIRONMENT, input, { economyStore });
  expect(joined.idempotent).toBe(false);
}

describe("Coin-stake tables: re-join after a refunded join", () => {
  it("charges a re-join after a refund once net and seats the player", async () => {
    const store = new InMemoryLudoStore();
    const economyStore = new InMemoryLudoEconomyStore();
    const matchId = await waitingCoinMatch(store, economyStore);

    await joinAfterRefunds(store, economyStore, matchId, 1);

    expect(isSeated(store, matchId, "guest")).toBe(true);
    expect(await balanceOf(economyStore, "guest")).toBe(0);
    expect(await netPaid(economyStore, "guest", matchId)).toBe(FEE);
    const keys = (await ledgerOf(economyStore, "guest"))
      .filter((t) => t.sourceRef === matchId)
      .map((t) => t.idempotencyKey);
    expect(keys).toEqual([
      coinEntryKey(matchId, "guest", 0),
      coinEntryRollbackKey(matchId, "guest", 0),
      coinEntryKey(matchId, "guest", 1),
    ]);
  });

  it("charges a third attempt after two refunded joins", async () => {
    const store = new InMemoryLudoStore();
    const economyStore = new InMemoryLudoEconomyStore();
    const matchId = await waitingCoinMatch(store, economyStore);

    await joinAfterRefunds(store, economyStore, matchId, 2);

    expect(isSeated(store, matchId, "guest")).toBe(true);
    expect(await balanceOf(economyStore, "guest")).toBe(0);
    expect(await netPaid(economyStore, "guest", matchId)).toBe(FEE);
  });

  it("rejects a re-join after a refund when the refunded balance was spent", async () => {
    const store = new InMemoryLudoStore();
    const economyStore = new InMemoryLudoEconomyStore();
    const matchId = await waitingCoinMatch(store, economyStore);
    const input = { subject: "guest", matchId, idempotencyKey: "guest-join" };
    await expect(
      joinMatch(failingStore(store, 1), ENVIRONMENT, input, { economyStore }),
    ).rejects.toBeInstanceOf(LudoStorageError);
    await economyStore.appendLedgerEntry(ENVIRONMENT, {
      subject: "guest",
      currency: "coins",
      delta: -FEE,
      reason: "coin_table_entry",
      sourceRef: "elsewhere",
      idempotencyKey: "spent-elsewhere",
      now: new Date().toISOString(),
    });

    await expect(joinMatch(store, ENVIRONMENT, input, { economyStore })).rejects.toMatchObject({
      code: "ludo_insufficient_balance",
    });
    expect(isSeated(store, matchId, "guest")).toBe(false);
    expect(await netPaid(economyStore, "guest", matchId)).toBe(0);
  });

  it("never charges a second time when a successful join is replayed", async () => {
    const store = new InMemoryLudoStore();
    const economyStore = new InMemoryLudoEconomyStore();
    const matchId = await waitingCoinMatch(store, economyStore);
    // Headroom, so a replay is not stopped by the balance pre-check alone.
    await economyStore.appendLedgerEntry(ENVIRONMENT, {
      subject: "guest",
      currency: "coins",
      delta: FEE,
      reason: "starter_grant",
      idempotencyKey: "headroom:guest",
      now: new Date().toISOString(),
    });
    const input = { subject: "guest", matchId, idempotencyKey: "guest-join" };

    const first = await joinMatch(store, ENVIRONMENT, input, { economyStore });
    const replay = await joinMatch(store, ENVIRONMENT, input, { economyStore });
    expect(first.idempotent).toBe(false);
    expect(replay.idempotent).toBe(true);
    // A different key for the same subject hits the live entry: no charge.
    await expect(
      joinMatch(store, ENVIRONMENT, { ...input, idempotencyKey: "guest-join-2" }, { economyStore }),
    ).rejects.toMatchObject({ code: "ludo_match_not_joinable" });

    expect(await balanceOf(economyStore, "guest")).toBe(FEE);
    expect(await netPaid(economyStore, "guest", matchId)).toBe(FEE);
    const entries = (await ledgerOf(economyStore, "guest")).filter(
      (t) => t.reason === "coin_table_entry",
    );
    expect(entries).toHaveLength(1);
  });

  it("refunds exactly the paid entry when a match joined after a refund is abandoned", async () => {
    const store = new InMemoryLudoStore();
    const economyStore = new InMemoryLudoEconomyStore();
    const matchId = await waitingCoinMatch(store, economyStore);
    await joinAfterRefunds(store, economyStore, matchId, 1);

    await store.transact(ENVIRONMENT, async (state) => {
      const row = state.matches.find((m) => m.matchId === matchId);
      if (!row) throw new Error("match not found");
      row.turnDeadlineAt = new Date(Date.now() - 60_000).toISOString();
      const players = state.players
        .filter((p) => p.matchId === matchId)
        .sort((a, b) => a.seat - b.seat);
      players[0].missCount = LUDO_FORFEIT_MISS_THRESHOLD - 1;
      players[1].missCount = LUDO_FORFEIT_MISS_THRESHOLD;
      row.currentTurnSeat = players[1].seat;
      return undefined;
    });
    expect(await sweepTimeouts(store, ENVIRONMENT, undefined, { economyStore })).toBe(1);

    expect((await economyStore.getEscrow(ENVIRONMENT, matchId))?.status).toBe("refunded");
    for (const subject of ["host", "guest"]) {
      expect(await balanceOf(economyStore, subject)).toBe(FEE);
      expect(await netPaid(economyStore, subject, matchId)).toBe(0);
    }
  });
});
