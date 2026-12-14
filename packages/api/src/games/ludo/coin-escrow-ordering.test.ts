/// ludo-e2e LOG1 / S11 regression: a coin-stake match's escrow row has a
/// foreign key to its `ludo_matches` row in Postgres
/// (`ludo_coin_table_escrow_match_fk`), which the plain in-memory stores do
/// not enforce. `FkEnforcingEconomyStore` below mirrors that constraint, so
/// these tests fail if `createMatch` ever inserts the escrow row before the
/// match row again. They also pin the money-safety contract: any failure
/// after the entry-fee debit refunds it and leaves no unescrowed match.
import { describe, expect, it, vi } from "vitest";
import type { LudoEnvironment } from "./contracts";
import { getEconomyConfig } from "./economy-config";
import { InMemoryLudoEconomyStore } from "./economy-store";
import type { LudoCoinTableEscrowRow } from "./economy-store-types";
import { LudoInsufficientBalanceError, LudoMatchNotJoinableError } from "./errors";
import { InMemoryLudoStore } from "./memory-store";
import { createRoom, joinRoom } from "./room-service";
import { createMatch, joinMatch } from "./service";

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
const LOW_FEE = getEconomyConfig().coinTables.low.entryFee;

type EscrowInput = Omit<LudoCoinTableEscrowRow, "environment" | "status" | "resolvedAt">;

/** Rejects `createEscrow` unless the match row already exists, exactly like
 * the Postgres foreign key does; `failEscrow` forces every create to throw. */
class FkEnforcingEconomyStore extends InMemoryLudoEconomyStore {
  failEscrow = false;
  escrowAttempts = 0;

  constructor(private readonly ludoStore: InMemoryLudoStore) {
    super();
  }

  override async createEscrow(
    environment: LudoEnvironment,
    row: EscrowInput,
  ): Promise<LudoCoinTableEscrowRow> {
    this.escrowAttempts += 1;
    if (this.failEscrow) throw new Error("simulated escrow insert failure");
    const matchExists = this.ludoStore
      .snapshot(environment)
      .matches.some((m) => m.matchId === row.matchId);
    if (!matchExists) {
      throw new Error(
        'insert or update on table "ludo_coin_table_escrow" violates foreign key constraint "ludo_coin_table_escrow_match_fk"',
      );
    }
    return super.createEscrow(environment, row);
  }
}

function setup() {
  const store = new InMemoryLudoStore();
  const economyStore = new FkEnforcingEconomyStore(store);
  return { store, economyStore };
}

async function grant(economyStore: InMemoryLudoEconomyStore, subject: string, amount: number) {
  await economyStore.appendLedgerEntry(ENVIRONMENT, {
    subject,
    currency: "coins",
    delta: amount,
    reason: "starter_grant",
    idempotencyKey: `grant:${subject}:${amount}`,
    now: new Date().toISOString(),
  });
}

const balance = (economyStore: InMemoryLudoEconomyStore, subject: string) =>
  economyStore.getBalance(ENVIRONMENT, subject, "coins");

describe("createMatch coin-stake ordering (LOG1)", () => {
  it("writes the match row before the escrow row, so the FK is satisfied", async () => {
    const { store, economyStore } = setup();
    await grant(economyStore, "alice", 5000);

    const created = await createMatch(
      store,
      ENVIRONMENT,
      { subject: "alice", mode: "quick", seats: 2, idempotencyKey: "c1", coinTier: "low" },
      "direct",
      { economyStore },
    );

    const escrow = await economyStore.getEscrow(ENVIRONMENT, created.matchState.matchId);
    expect(escrow?.status).toBe("held");
    expect(escrow?.pot).toBe(LOW_FEE * 2);
    expect(await balance(economyStore, "alice")).toBe(5000 - LOW_FEE);
  });

  it("refunds the debit and removes the match when the escrow insert fails", async () => {
    const { store, economyStore } = setup();
    await grant(economyStore, "alice", 5000);
    economyStore.failEscrow = true;

    for (let attempt = 0; attempt < 3; attempt++) {
      await expect(
        createMatch(
          store,
          ENVIRONMENT,
          { subject: "alice", mode: "quick", seats: 2, idempotencyKey: "c1", coinTier: "low" },
          "direct",
          { economyStore },
        ),
      ).rejects.toThrow("simulated escrow insert failure");
    }

    expect(await balance(economyStore, "alice")).toBe(5000);
    const snapshot = store.snapshot(ENVIRONMENT);
    expect(snapshot.matches).toHaveLength(0);
    expect(snapshot.players).toHaveLength(0);
    expect(snapshot.commands).toHaveLength(0);

    // Once the escrow store recovers, the same idempotency key creates the
    // match normally and debits exactly once.
    economyStore.failEscrow = false;
    const created = await createMatch(
      store,
      ENVIRONMENT,
      { subject: "alice", mode: "quick", seats: 2, idempotencyKey: "c1", coinTier: "low" },
      "direct",
      { economyStore },
    );
    expect(created.idempotent).toBe(false);
    expect(await balance(economyStore, "alice")).toBe(5000 - LOW_FEE);
  });

  it("never debits when the balance is insufficient", async () => {
    const { store, economyStore } = setup();
    await grant(economyStore, "alice", LOW_FEE - 1);
    await expect(
      createMatch(
        store,
        ENVIRONMENT,
        { subject: "alice", mode: "quick", seats: 2, idempotencyKey: "c1", coinTier: "low" },
        "direct",
        { economyStore },
      ),
    ).rejects.toBeInstanceOf(LudoInsufficientBalanceError);
    expect(await balance(economyStore, "alice")).toBe(LOW_FEE - 1);
    expect(economyStore.escrowAttempts).toBe(0);
  });

  it("self-heals a committed coin match whose escrow row is missing on idempotent replay", async () => {
    const { store, economyStore } = setup();
    await grant(economyStore, "alice", 5000);
    // Simulates a crash between the match commit and the escrow insert:
    // the match + create_match command exist, the escrow row does not.
    const now = new Date().toISOString();
    await store.transact(ENVIRONMENT, async (state) => {
      state.matches.push({
        matchId: "m-crashed",
        environment: ENVIRONMENT,
        mode: "quick",
        status: "waiting",
        seatCount: 2,
        rulesVersion: "x",
        currentTurnSeat: 0,
        phase: "awaiting_roll",
        sixStreak: 0,
        turnDeadlineAt: null,
        revision: 0,
        matchOrigin: "direct",
        createdAt: now,
        updatedAt: now,
      });
      state.players.push({
        matchId: "m-crashed",
        environment: ENVIRONMENT,
        seat: 0,
        subject: "alice",
        isBot: false,
        botDifficulty: null,
        displayNameCache: null,
        connectedAt: now,
        missCount: 0,
      });
      state.commands.push({
        matchId: "m-crashed",
        environment: ENVIRONMENT,
        idempotencyKey: "c1",
        commandType: "create_match",
        resultSummary: { matchId: "m-crashed" },
        createdAt: now,
      });
    });

    const replay = await createMatch(
      store,
      ENVIRONMENT,
      { subject: "alice", mode: "quick", seats: 2, idempotencyKey: "c1", coinTier: "low" },
      "direct",
      { economyStore },
    );
    expect(replay.idempotent).toBe(true);
    const escrow = await economyStore.getEscrow(ENVIRONMENT, "m-crashed");
    expect(escrow?.status).toBe("held");
    expect(escrow?.pot).toBe(LOW_FEE * 2);

    // A later joiner is therefore charged, not seated for free.
    await grant(economyStore, "bob", 5000);
    await joinMatch(
      store,
      ENVIRONMENT,
      { subject: "bob", matchId: "m-crashed", idempotencyKey: "j1" },
      { economyStore },
    );
    expect(await balance(economyStore, "bob")).toBe(5000 - LOW_FEE);
  });
});

describe("joinRoom on a coin-tier room (S11)", () => {
  async function coinRoom(store: InMemoryLudoStore) {
    const { room } = await createRoom(store, ENVIRONMENT, {
      subject: "owner",
      mode: "quick",
      seatTarget: 2,
      idempotencyKey: "room-1",
      coinTier: "low",
    });
    return room.roomCode;
  }

  it("lets a funded joiner fill the room, charging both seats once", async () => {
    const { store, economyStore } = setup();
    await grant(economyStore, "owner", 5000);
    await grant(economyStore, "joiner", 5000);
    const roomCode = await coinRoom(store);

    const joined = await joinRoom(
      store,
      ENVIRONMENT,
      { subject: "joiner", roomCode, idempotencyKey: "join-1" },
      { economyStore },
    );
    expect(joined.matchState.status).toBe("active");
    expect(await balance(economyStore, "owner")).toBe(5000 - LOW_FEE);
    expect(await balance(economyStore, "joiner")).toBe(5000 - LOW_FEE);
    const escrow = await economyStore.getEscrow(ENVIRONMENT, joined.matchState.matchId);
    expect(escrow?.pot).toBe(LOW_FEE * 2);
  });

  it("never drains the owner's wallet when repeated joins fail on escrow", async () => {
    const { store, economyStore } = setup();
    await grant(economyStore, "owner", 5000);
    await grant(economyStore, "joiner", 5000);
    const roomCode = await coinRoom(store);
    economyStore.failEscrow = true;

    for (let attempt = 0; attempt < 6; attempt++) {
      await expect(
        joinRoom(
          store,
          ENVIRONMENT,
          { subject: "joiner", roomCode, idempotencyKey: `join-${attempt}` },
          { economyStore },
        ),
      ).rejects.toThrow();
    }
    expect(await balance(economyStore, "owner")).toBe(5000);
    expect(await balance(economyStore, "joiner")).toBe(5000);
    expect(store.snapshot(ENVIRONMENT).rooms[0].matchId).toBeNull();
  });

  it("rejects the owner joining their own room without debiting them", async () => {
    const { store, economyStore } = setup();
    await grant(economyStore, "owner", 5000);
    const roomCode = await coinRoom(store);
    await expect(
      joinRoom(
        store,
        ENVIRONMENT,
        { subject: "owner", roomCode, idempotencyKey: "self-join" },
        { economyStore },
      ),
    ).rejects.toBeInstanceOf(LudoMatchNotJoinableError);
    expect(await balance(economyStore, "owner")).toBe(5000);
    expect(store.snapshot(ENVIRONMENT).matches).toHaveLength(0);
  });

  it("rejects an underfunded joiner before the owner's stake is taken", async () => {
    const { store, economyStore } = setup();
    await grant(economyStore, "owner", 5000);
    await grant(economyStore, "joiner", LOW_FEE - 1);
    const roomCode = await coinRoom(store);
    await expect(
      joinRoom(
        store,
        ENVIRONMENT,
        { subject: "joiner", roomCode, idempotencyKey: "join-1" },
        { economyStore },
      ),
    ).rejects.toBeInstanceOf(LudoInsufficientBalanceError);
    expect(await balance(economyStore, "owner")).toBe(5000);
    expect(store.snapshot(ENVIRONMENT).matches).toHaveLength(0);
  });
});
