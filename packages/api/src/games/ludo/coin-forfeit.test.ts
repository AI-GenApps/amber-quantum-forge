/// Coin-table forfeiture (owner decision 2026-12-10, `coin-forfeit.ts`): an
/// AFK coin seat is forfeited instead of bot-filled and the opponent is paid,
/// a never-connected seat is refunded, server bots are unaffected, and free
/// play keeps bot-fill / three-miss forfeits.
import { describe, expect, it, vi } from "vitest";
import { coinTierOfMatch, planCoinSettlement } from "./coin-forfeit";
import type { LudoEnvironment, LudoMatchState } from "./contracts";
import { FunctionDiceSource } from "./dice";
import { getEconomyConfig } from "./economy-config";
import { InMemoryLudoEconomyStore } from "./economy-store";
import { LudoWrongTurnError } from "./errors";
import { InMemoryLudoStore } from "./memory-store";
import { createMatch, getMatchState, joinMatch, processCommand, sweepTimeouts } from "./service";
import { emptyLudoState, type LudoMatchRow } from "./store";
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
const LOW = getEconomyConfig().coinTables.low;
const FEE = LOW.entryFee;
/** Every roll is a 1: in classic no token can leave the yard, so each roll
 * just passes the turn, which keeps these scenarios about timeouts only. */
const ONES = new FunctionDiceSource(() => 1);

interface Table {
  store: InMemoryLudoStore;
  economyStore: InMemoryLudoEconomyStore;
  matchId: string;
  subjects: string[];
}

async function seatTable(
  seats: number,
  origin: LudoMatchRow["matchOrigin"],
  coin: boolean,
): Promise<Table> {
  const store = new InMemoryLudoStore();
  const economyStore = new InMemoryLudoEconomyStore();
  const subjects = Array.from({ length: seats }, (_, i) => `human-${i}`);
  for (const subject of subjects) {
    await economyStore.appendLedgerEntry(ENVIRONMENT, {
      subject,
      currency: "coins",
      delta: FEE,
      reason: "starter_grant",
      idempotencyKey: `grant:${subject}`,
      now: new Date().toISOString(),
    });
  }
  const deps = { economyStore };
  const created = await createMatch(
    store,
    ENVIRONMENT,
    {
      subject: subjects[0],
      mode: "classic",
      seats,
      idempotencyKey: "create",
      coinTier: coin ? "low" : undefined,
    },
    origin,
    deps,
  );
  const matchId = created.matchState.matchId;
  for (let i = 1; i < seats; i++) {
    await joinMatch(
      store,
      ENVIRONMENT,
      { subject: subjects[i], matchId, idempotencyKey: `join-${i}` },
      deps,
    );
  }
  return { store, economyStore, matchId, subjects };
}

let counter = 0;
async function roll(table: Table, seat: number): Promise<LudoMatchState> {
  const result = await processCommand(
    table.store,
    ENVIRONMENT,
    table.subjects[seat],
    { type: "roll_dice", matchId: table.matchId, idempotencyKey: `roll-${counter++}` },
    { economyStore: table.economyStore, diceSource: ONES },
  );
  return result.matchState;
}

/** Expires the current turn's deadline and lets the Cron sweeper apply it. */
async function expireTurn(table: Table): Promise<void> {
  await table.store.transact(ENVIRONMENT, async (state) => {
    const row = state.matches.find((m) => m.matchId === table.matchId);
    if (row) row.turnDeadlineAt = new Date(Date.now() - 1_000).toISOString();
    return undefined;
  });
  await sweepTimeouts(table.store, ENVIRONMENT, undefined, {
    economyStore: table.economyStore,
    diceSource: ONES,
  });
}

function snapshot(table: Table) {
  const state = table.store.snapshot(ENVIRONMENT);
  const row = state.matches.find((m) => m.matchId === table.matchId) as LudoMatchRow;
  const players = state.players
    .filter((p) => p.matchId === table.matchId)
    .sort((a, b) => a.seat - b.seat);
  const forfeitEvents = state.events.filter(
    (e) => e.matchId === table.matchId && e.eventType === "seat_forfeited",
  );
  return { row, players, forfeitEvents };
}

async function balance(table: Table, seat: number): Promise<number> {
  return table.economyStore.getBalance(ENVIRONMENT, table.subjects[seat], "coins");
}

async function ledger(table: Table, seat: number, reason: string) {
  return (
    await table.economyStore.listWalletTransactions(ENVIRONMENT, table.subjects[seat], "coins")
  ).filter((t) => t.reason === reason);
}

describe("coin tables: AFK seat forfeits after the miss threshold", () => {
  it("forfeits a matchmaking coin seat after N misses (no bot-fill) and pays the opponent", async () => {
    const table = await seatTable(2, "matchmaking", true);
    // Both players act once, then seat 1 goes AFK.
    await roll(table, 0);
    await roll(table, 1);
    for (let miss = 1; miss <= LUDO_FORFEIT_MISS_THRESHOLD; miss++) {
      await roll(table, 0);
      expect(snapshot(table).row.status).toBe("active");
      await expireTurn(table);
    }

    const { row, players, forfeitEvents } = snapshot(table);
    expect(row.status).toBe("finished");
    expect(players[1].isBot).toBe(false);
    expect(forfeitEvents.map((e) => (e.payload as { seat: number }).seat)).toEqual([1]);

    // 2p: winner gets pot - rake; the forfeited seat's fee stays in the pot.
    const pot = FEE * 2;
    expect(await balance(table, 0)).toBe(pot - Math.round((pot * LOW.rakePercentOfGrossPot) / 100));
    expect(await balance(table, 1)).toBe(0);
    expect(await ledger(table, 1, "coin_table_refund")).toHaveLength(0);
    expect((await table.economyStore.getEscrow(ENVIRONMENT, table.matchId))?.status).toBe(
      "paid_out",
    );

    // Settling again (any later read) never pays twice.
    await getMatchState(table.store, ENVIRONMENT, table.subjects[0], table.matchId, {
      economyStore: table.economyStore,
    });
    expect(await ledger(table, 0, "coin_table_payout")).toHaveLength(1);
  });

  it("does not forfeit a seat that acted before reaching the threshold", async () => {
    const table = await seatTable(2, "matchmaking", true);
    await roll(table, 0);
    await roll(table, 1);
    await roll(table, 0);
    await expireTurn(table); // seat 1 misses once...
    await roll(table, 0);
    await roll(table, 1); // ...then acts again, resetting its streak.
    const { row, players, forfeitEvents } = snapshot(table);
    expect(row.status).toBe("active");
    expect(players[1].missCount).toBe(0);
    expect(forfeitEvents).toHaveLength(0);
  });
});

describe("coin tables: a seat that never connected", () => {
  it("2p: is forfeited on its first missed turn and the match is void: both seats refunded, no rake", async () => {
    const table = await seatTable(2, "matchmaking", true);
    // Seat 0 never acts: its first turn expires.
    await expireTurn(table);

    const { row, forfeitEvents } = snapshot(table);
    expect(row.status).toBe("finished");
    expect(forfeitEvents.map((e) => (e.payload as { seat: number }).seat)).toEqual([0]);

    // Void: the player who showed up never pays rake on their own coins.
    for (const seat of [0, 1]) {
      expect(await balance(table, seat)).toBe(FEE);
      expect(await ledger(table, seat, "coin_table_refund")).toHaveLength(1);
      expect(await ledger(table, seat, "coin_table_payout")).toHaveLength(0);
    }
    expect((await table.economyStore.getEscrow(ENVIRONMENT, table.matchId))?.status).toBe(
      "refunded",
    );

    // Settling again (any later read) never refunds twice.
    await getMatchState(table.store, ENVIRONMENT, table.subjects[1], table.matchId, {
      economyStore: table.economyStore,
    });
    expect(await ledger(table, 1, "coin_table_refund")).toHaveLength(1);
    expect(await balance(table, 1)).toBe(FEE);
  });

  it("4p: refunds each never-connected seat, skips forfeited turns at once, and pays the last seat", async () => {
    const table = await seatTable(4, "room", true);
    await roll(table, 0); // seat 0 is here; seats 1-3 never connect.
    await expireTurn(table); // seat 1
    expect(snapshot(table).row.currentTurnSeat).toBe(2);
    await expireTurn(table); // seat 2
    expect(snapshot(table).row.currentTurnSeat).toBe(3);
    await roll(table, 3); // seat 3 shows up after all.
    await roll(table, 0);
    // Seats 1 and 2 are forfeited: their turns are skipped without waiting.
    expect(snapshot(table).row.currentTurnSeat).toBe(1);
    const read = await getMatchState(table.store, ENVIRONMENT, table.subjects[0], table.matchId, {
      economyStore: table.economyStore,
    });
    expect(read.matchState.players[read.matchState.currentPlayerIndex].seat).toBe(3);
    // A forfeited seat can never act again.
    await expect(roll(table, 1)).rejects.toBeInstanceOf(LudoWrongTurnError);

    for (let miss = 1; miss <= LUDO_FORFEIT_MISS_THRESHOLD; miss++) {
      await expireTurn(table); // seat 3 goes AFK for good
      if (snapshot(table).row.status !== "active") break;
      await roll(table, 0);
      await getMatchState(table.store, ENVIRONMENT, table.subjects[0], table.matchId, {
        economyStore: table.economyStore,
      });
    }
    const { row } = snapshot(table);
    expect(row.status).toBe("finished");

    // Effective pot = 4 fees - 2 refunds = 1000. Only seat 0 placed among
    // non-forfeited seats, so it takes 1000 - 5% = 950. Seat 3 played, so it
    // is not refunded: its fee stays in the pot.
    expect(await balance(table, 1)).toBe(FEE);
    expect(await balance(table, 2)).toBe(FEE);
    expect(await balance(table, 3)).toBe(0);
    expect(await balance(table, 0)).toBe(950);
    expect((await table.economyStore.getEscrow(ENVIRONMENT, table.matchId))?.status).toBe(
      "paid_out",
    );
  });
});

describe("coin tables: server bots are unaffected", () => {
  it("never times out, forfeits or refunds a bot: seat", async () => {
    const table = await seatTable(1 + 1, "matchmaking", true);
    // Turn seat 1 into a server bot (the shape matchmaking bot-fill writes).
    await table.store.transact(ENVIRONMENT, async (state) => {
      const bot = state.players.find((p) => p.matchId === table.matchId && p.seat === 1);
      if (bot) {
        bot.subject = "bot:test";
        bot.isBot = true;
        bot.botDifficulty = "medium";
      }
      return undefined;
    });
    table.subjects[1] = "bot:test";
    await roll(table, 0);
    // The bot's turn, with its deadline long gone: the bot moves, no timeout.
    await table.store.transact(ENVIRONMENT, async (state) => {
      const row = state.matches.find((m) => m.matchId === table.matchId);
      if (row) {
        row.turnDeadlineAt = new Date(Date.now() - 60_000).toISOString();
        row.updatedAt = new Date(Date.now() - 60_000).toISOString();
      }
      return undefined;
    });
    await getMatchState(table.store, ENVIRONMENT, table.subjects[0], table.matchId, {
      economyStore: table.economyStore,
      diceSource: ONES,
    });
    const { row, players, forfeitEvents } = snapshot(table);
    expect(row.status).toBe("active");
    expect(row.currentTurnSeat).toBe(0);
    expect(players[1].missCount).toBe(0);
    expect(forfeitEvents).toHaveLength(0);
  });
});

describe("free play keeps today's behaviour", () => {
  it("matchmaking: an AFK seat is bot-filled after N misses, never forfeited", async () => {
    const table = await seatTable(2, "matchmaking", false);
    await roll(table, 0);
    await roll(table, 1);
    for (let miss = 1; miss <= LUDO_FORFEIT_MISS_THRESHOLD; miss++) {
      await roll(table, 0);
      await expireTurn(table);
    }
    const { row, players, forfeitEvents } = snapshot(table);
    expect(row.status).toBe("active");
    expect(players[1].isBot).toBe(true);
    expect(forfeitEvents).toHaveLength(0);
  });

  it("matchmaking: a never-connected seat is not forfeited on its first miss", async () => {
    const table = await seatTable(2, "matchmaking", false);
    await expireTurn(table);
    const { row, players, forfeitEvents } = snapshot(table);
    expect(row.status).toBe("active");
    expect(players[0].missCount).toBe(1);
    expect(forfeitEvents).toHaveLength(0);
  });

  it("room: a never-connected seat still needs N misses to forfeit", async () => {
    const table = await seatTable(2, "room", false);
    await expireTurn(table);
    expect(snapshot(table).row.status).toBe("active");
    await roll(table, 1);
    await expireTurn(table);
    await roll(table, 1);
    await expireTurn(table);
    const { row, forfeitEvents } = snapshot(table);
    expect(row.status).toBe("finished");
    expect(forfeitEvents.map((e) => (e.payload as { seat: number }).seat)).toEqual([0]);
  });
});

describe("planCoinSettlement (exact payout math)", () => {
  const status = (forfeited: number[], refunded: number[] = []) => ({
    forfeited: new Set(forfeited),
    refunded: new Set(refunded),
  });

  it("matches the pre-existing payouts when nobody forfeited", () => {
    expect(
      planCoinSettlement({
        pot: 1000,
        seatCount: 2,
        tierConfig: LOW,
        winnerOrder: [1],
        status: status([]),
      }).payouts,
    ).toEqual([{ seat: 1, amount: 950 }]);
    expect(
      planCoinSettlement({
        pot: 2000,
        seatCount: 4,
        tierConfig: LOW,
        winnerOrder: [2, 0, 1, 3],
        status: status([]),
      }).payouts,
    ).toEqual([
      { seat: 2, amount: 1400 },
      { seat: 0, amount: 500 },
    ]);
  });

  it("never pays a forfeited seat: a forfeited runner-up's place moves down", () => {
    const plan = planCoinSettlement({
      pot: 2000,
      seatCount: 4,
      tierConfig: LOW,
      winnerOrder: [2, 0, 1, 3],
      status: status([0]),
    });
    expect(plan.payouts).toEqual([
      { seat: 2, amount: 1400 },
      { seat: 1, amount: 500 },
    ]);
  });

  it("4p with one never-connected seat: percentages apply to the pot minus its refund", () => {
    const plan = planCoinSettlement({
      pot: 2000,
      seatCount: 4,
      tierConfig: LOW,
      winnerOrder: [2, 0, 3, 1],
      status: status([1], [1]),
    });
    expect(plan.refundSeats).toEqual([1]);
    expect(plan.effectivePot).toBe(1500);
    expect(plan.payouts).toEqual([
      { seat: 2, amount: 1050 },
      { seat: 0, amount: 375 },
    ]);
    // Refund 500 + 1050 + 375 = 1925 credited; rake 75 = 5% of 1500.
  });

  it("4p where every other seat forfeited: the last seat takes the pot minus rake", () => {
    const plan = planCoinSettlement({
      pot: 2000,
      seatCount: 4,
      tierConfig: LOW,
      winnerOrder: [0, 1, 2, 3],
      status: status([1, 2, 3], [1]),
    });
    expect(plan.payouts).toEqual([{ seat: 0, amount: 1425 }]);
  });

  it("voids a 2p match whose opponent never connected: both refunded, no rake", () => {
    const plan = planCoinSettlement({
      pot: 1000,
      seatCount: 2,
      tierConfig: LOW,
      winnerOrder: [1, 0],
      status: status([0], [0]),
    });
    expect(plan).toMatchObject({ voided: true, refundSeats: [0, 1], payouts: [] });
  });

  it("does not void a 2p match whose opponent played before going AFK", () => {
    const plan = planCoinSettlement({
      pot: 1000,
      seatCount: 2,
      tierConfig: LOW,
      winnerOrder: [1, 0],
      status: status([0]),
    });
    expect(plan).toMatchObject({
      voided: false,
      refundSeats: [],
      payouts: [{ seat: 1, amount: 950 }],
    });
  });

  it("voids (refunds everyone) when no non-forfeited seat placed", () => {
    const plan = planCoinSettlement({
      pot: 1000,
      seatCount: 2,
      tierConfig: LOW,
      winnerOrder: [0],
      status: status([0, 1]),
    });
    expect(plan).toMatchObject({ voided: true, refundSeats: [0, 1], payouts: [] });
  });
});

describe("coinTierOfMatch", () => {
  it("reads the tier from the create command, else a matched ticket or room (older matches)", () => {
    const state = emptyLudoState();
    state.commands.push({
      matchId: "m-new",
      environment: ENVIRONMENT,
      idempotencyKey: "c",
      commandType: "create_match",
      resultSummary: { matchId: "m-new", coinTier: "mid" },
      createdAt: "2026-01-01T00:00:00.000Z",
    });
    const base = { environment: ENVIRONMENT, mode: "classic" as const, seatTarget: 2 };
    const times = { createdAt: "2026-01-01T00:00:00.000Z", expiresAt: "2026-01-01T00:05:00.000Z" };
    state.matchmakingTickets.push({
      ...base,
      ...times,
      ticketId: "t",
      subject: "a",
      status: "matched",
      matchedMatchId: "m-ticket",
      coinTier: "high",
    });
    state.rooms.push({
      ...base,
      ...times,
      roomCode: "R",
      ownerSubject: "a",
      matchId: "m-room",
      coinTier: "low",
    });
    state.rooms.push({
      ...base,
      ...times,
      roomCode: "F",
      ownerSubject: "a",
      matchId: "m-free",
      coinTier: null,
    });
    expect(coinTierOfMatch(state, "m-new")).toBe("mid");
    expect(coinTierOfMatch(state, "m-ticket")).toBe("high");
    expect(coinTierOfMatch(state, "m-room")).toBe("low");
    expect(coinTierOfMatch(state, "m-free")).toBeNull();
    expect(coinTierOfMatch(state, "m-unknown")).toBeNull();
  });
});
