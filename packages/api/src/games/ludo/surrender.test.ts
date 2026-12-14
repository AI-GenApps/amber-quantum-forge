/// The `surrender` command (`seat-commands.ts`): quitting an online match
/// forfeits the seat at once, on any turn and in any phase. A 2-seat match
/// ends with the other seat winning, a 3-4 seat match plays on without the
/// quitter, a coin stake is never paid back, and the state rebuilt from the
/// event log always matches the one that was played.
import { describe, expect, it, vi } from "vitest";
import { listActiveMatches } from "./active-matches";
import type { LudoEnvironment, LudoMatchState, LudoMode } from "./contracts";
import { FunctionDiceSource, type LudoDiceSource } from "./dice";
import { getEconomyConfig } from "./economy-config";
import { InMemoryLudoEconomyStore } from "./economy-store";
import { legalMoves } from "./engine";
import { LudoForbiddenSeatError, LudoWrongPhaseError, LudoWrongTurnError } from "./errors";
import { reconstructEngineState } from "./match-view";
import { InMemoryLudoStore } from "./memory-store";
import { createMatch, getMatchState, joinMatch, processCommand, sweepTimeouts } from "./service";
import type { LudoMatchRow } from "./store";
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
/** Every roll is a 1: in classic no token can leave the yard. */
const ONES = new FunctionDiceSource(() => 1);
const SIXES = new FunctionDiceSource(() => 6);

interface Table {
  store: InMemoryLudoStore;
  economyStore: InMemoryLudoEconomyStore;
  matchId: string;
  subjects: string[];
}

interface TableOptions {
  origin?: LudoMatchRow["matchOrigin"];
  coin?: boolean;
  mode?: LudoMode;
  /** Seats filled with server bots instead of humans. */
  bots?: number[];
}

async function seatTable(seats: number, options: TableOptions = {}): Promise<Table> {
  const { origin = "room", coin = false, mode = "classic", bots = [] } = options;
  const store = new InMemoryLudoStore();
  const economyStore = new InMemoryLudoEconomyStore();
  const subjects = Array.from({ length: seats }, (_, i) =>
    bots.includes(i) ? `bot:${i}` : `human-${i}`,
  );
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
      mode,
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
      {
        subject: subjects[i],
        matchId,
        idempotencyKey: `join-${i}`,
        bot: bots.includes(i) ? { difficulty: "medium" } : undefined,
      },
      deps,
    );
  }
  return { store, economyStore, matchId, subjects };
}

let counter = 0;
const key = (name: string) => `${name}-${counter++}`;

async function send(
  table: Table,
  seat: number,
  command: { type: "roll_dice" | "surrender" } | { type: "move_token"; tokenId: number },
  diceSource: LudoDiceSource = ONES,
  idempotencyKey = key(command.type),
) {
  return processCommand(
    table.store,
    ENVIRONMENT,
    table.subjects[seat],
    { ...command, matchId: table.matchId, idempotencyKey },
    { economyStore: table.economyStore, diceSource },
  );
}

async function surrender(table: Table, seat: number): Promise<LudoMatchState> {
  return (await send(table, seat, { type: "surrender" })).matchState;
}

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
  const events = state.events.filter((e) => e.matchId === table.matchId);
  const replayed = reconstructEngineState(row, players, events);
  return { row, players, events, replayed };
}

const eventTypes = (table: Table) => snapshot(table).events.map((e) => e.eventType);

async function balance(table: Table, seat: number): Promise<number> {
  return table.economyStore.getBalance(ENVIRONMENT, table.subjects[seat], "coins");
}

describe("surrender: 2 seats", () => {
  for (const [title, quitter] of [
    ["on the quitter's own turn", 0],
    ["on the opponent's turn", 1],
  ] as const) {
    it(`ends the match at once with the other seat winning, ${title}`, async () => {
      const table = await seatTable(2);
      const winner = 1 - quitter;

      const state = await surrender(table, quitter);

      expect(state.status).toBe("finished");
      expect(state.winnerOrder).toEqual([winner, quitter]);
      expect(state.deadlineAt).toBeNull();
      expect(eventTypes(table)).toEqual(["seat_forfeited", "match_finished"]);
      expect(snapshot(table).replayed.winnerOrder).toEqual([winner, quitter]);
      // The remaining player's next poll sees the finished match.
      const seen = await getMatchState(
        table.store,
        ENVIRONMENT,
        table.subjects[winner],
        table.matchId,
      );
      expect(seen.matchState.status).toBe("finished");
    });
  }

  it("works in a free matchmaking match, which timeouts would only bot-fill", async () => {
    const table = await seatTable(2, { origin: "matchmaking" });
    const state = await surrender(table, 1);
    expect(state.winnerOrder).toEqual([0, 1]);
    expect(snapshot(table).players[1].isBot).toBe(false);
  });

  it("coin table: the other seat is paid and the quitter loses the stake", async () => {
    const table = await seatTable(2, { origin: "matchmaking", coin: true });
    await send(table, 0, { type: "roll_dice" });

    await surrender(table, 0);

    expect(await balance(table, 0)).toBe(0);
    expect(await balance(table, 1)).toBe(950);
    expect((await table.economyStore.getEscrow(ENVIRONMENT, table.matchId))?.status).toBe(
      "paid_out",
    );
  });

  it("coin table: quitting before ever rolling is neither refunded nor voided", async () => {
    const table = await seatTable(2, { origin: "matchmaking", coin: true });

    await surrender(table, 1);

    expect(await balance(table, 0)).toBe(950);
    expect(await balance(table, 1)).toBe(0);
  });

  it("applies a due timeout first: a never-connected opponent still voids the match", async () => {
    const table = await seatTable(2, { origin: "matchmaking", coin: true });
    await table.store.transact(ENVIRONMENT, async (state) => {
      const row = state.matches.find((m) => m.matchId === table.matchId);
      if (row) row.turnDeadlineAt = new Date(Date.now() - 1_000).toISOString();
      return undefined;
    });

    // Seat 0 never showed up and its deadline has passed when seat 1 quits.
    const state = await surrender(table, 1);

    expect(state.winnerOrder).toEqual([1, 0]);
    expect(await balance(table, 0)).toBe(FEE);
    expect(await balance(table, 1)).toBe(FEE);
  });
});

describe("surrender: 3 and 4 seats", () => {
  it("on the quitter's turn: the next seat is up and the quitter is skipped for good", async () => {
    const table = await seatTable(4);

    const state = await surrender(table, 0);

    expect(state.status).toBe("active");
    expect(state.currentPlayerIndex).toBe(1);
    expect(state.winnerOrder).toEqual([]);
    const turns: number[] = [];
    for (let i = 0; i < 6; i++) {
      const seat = snapshot(table).row.currentTurnSeat;
      turns.push(seat);
      await send(table, seat, { type: "roll_dice" });
    }
    expect(turns).toEqual([1, 2, 3, 1, 2, 3]);
    await expect(send(table, 0, { type: "roll_dice" })).rejects.toBeInstanceOf(LudoWrongTurnError);
    expect(eventTypes(table).filter((t) => t === "seat_forfeited")).toHaveLength(1);
  });

  it("on another seat's turn, mid-turn: the pending move survives and stays replayable", async () => {
    const table = await seatTable(4);
    await send(table, 0, { type: "roll_dice" }, SIXES);
    const deadline = snapshot(table).row.turnDeadlineAt;

    const state = await surrender(table, 2);

    expect(state.phase).toBe("awaiting_move");
    expect(state.currentPlayerIndex).toBe(0);
    expect(snapshot(table).row.turnDeadlineAt).toBe(deadline);
    const moved = await send(table, 0, { type: "move_token", tokenId: 0 }, SIXES);
    expect(moved.matchState.players[0].tokens[0].pathPosition).toBe(0);
    expect(snapshot(table).replayed.players[0].tokens[0].pathPosition).toBe(0);
  });

  it("a quit right after the quitter's own turn timed out still skips them for good", async () => {
    const table = await seatTable(3);
    await table.store.transact(ENVIRONMENT, async (state) => {
      const row = state.matches.find((m) => m.matchId === table.matchId);
      if (row) row.turnDeadlineAt = new Date(Date.now() - 1_000).toISOString();
      return undefined;
    });

    // Seat 0's deadline has passed when it quits: the timeout is logged first.
    await surrender(table, 0);

    const turns: number[] = [];
    for (let i = 0; i < 6; i++) {
      const { row, replayed } = snapshot(table);
      expect(replayed.players[replayed.currentPlayerIndex].seat).toBe(row.currentTurnSeat);
      turns.push(row.currentTurnSeat);
      await send(table, row.currentTurnSeat, { type: "roll_dice" });
    }
    expect(turns).toEqual([1, 2, 1, 2, 1, 2]);
    await expect(send(table, 0, { type: "roll_dice" })).rejects.toBeInstanceOf(LudoWrongTurnError);
  });

  it("a timeout swept just before another seat quits keeps the replay in step", async () => {
    const table = await seatTable(4);
    await expireTurn(table);

    await surrender(table, 2);
    const state = await surrender(table, 3);

    const { row, replayed } = snapshot(table);
    expect(replayed.players[replayed.currentPlayerIndex].seat).toBe(row.currentTurnSeat);
    expect(state.status).toBe("active");
    const turns: number[] = [];
    for (let i = 0; i < 4; i++) {
      const seat = snapshot(table).row.currentTurnSeat;
      turns.push(seat);
      await send(table, seat, { type: "roll_dice" });
    }
    expect(turns).not.toContain(2);
    expect(turns).not.toContain(3);
  });

  it("the quitter mid-turn: the pending roll is dropped", async () => {
    const table = await seatTable(3);
    await send(table, 0, { type: "roll_dice" }, SIXES);

    const state = await surrender(table, 0);

    expect(state.phase).toBe("awaiting_roll");
    expect(state.currentRoll).toBeNull();
    expect(state.currentPlayerIndex).toBe(1);
  });

  it("the last seat standing wins, with the quitters ranked after it", async () => {
    const table = await seatTable(4);
    await surrender(table, 1);
    await surrender(table, 3);
    const state = await surrender(table, 0);

    expect(state.status).toBe("finished");
    expect(state.winnerOrder).toEqual([2, 0, 1, 3]);
  });

  it("coin table: a quitter is never paid or refunded", async () => {
    const table = await seatTable(4, { origin: "matchmaking", coin: true });
    await surrender(table, 1);
    await surrender(table, 2);
    await surrender(table, 3);

    // Pot 2000, one eligible seat: 2000 less the 5% rake.
    expect(await balance(table, 0)).toBe(1900);
    for (const seat of [1, 2, 3]) expect(await balance(table, seat)).toBe(0);
  });

  it("is never brought back by timeouts or bot-fill", async () => {
    const table = await seatTable(3, { origin: "matchmaking" });
    await surrender(table, 1);

    for (let i = 0; i < LUDO_FORFEIT_MISS_THRESHOLD * 3; i++) await expireTurn(table);

    const { players, events, row } = snapshot(table);
    expect(players[1]).toMatchObject({ isBot: false, missCount: LUDO_FORFEIT_MISS_THRESHOLD });
    const turns = events
      .filter((e) => e.eventType === "turn_timed_out")
      .map((e) => (e.payload as { seat: number }).seat);
    expect(turns).not.toContain(1);
    expect(row.currentTurnSeat).not.toBe(1);
  });

  it("bot turns skip the quitter too", async () => {
    const table = await seatTable(4, { origin: "matchmaking", bots: [2, 3] });
    await surrender(table, 1);
    await send(table, 0, { type: "roll_dice" });
    // Let both bots' think delays lapse; the poll plays them.
    await table.store.transact(ENVIRONMENT, async (state) => {
      const row = state.matches.find((m) => m.matchId === table.matchId);
      if (row) row.updatedAt = new Date(Date.now() - 60_000).toISOString();
      return undefined;
    });

    await getMatchState(table.store, ENVIRONMENT, table.subjects[0], table.matchId, {
      diceSource: ONES,
    });

    const { row, events, replayed } = snapshot(table);
    const rolled = events
      .filter((e) => e.eventType === "dice_rolled")
      .map((e) => (e.payload as { seat: number }).seat);
    expect(rolled).toEqual([0, 2, 3]);
    expect(row.currentTurnSeat).toBe(0);
    expect(replayed.players[replayed.currentPlayerIndex].seat).toBe(0);
  });

  it("abandons a free match once only server bots are left", async () => {
    const table = await seatTable(4, { origin: "matchmaking", bots: [1, 2, 3] });

    const state = await surrender(table, 0);

    expect(state.status).toBe("abandoned");
    expect(eventTypes(table)).toEqual(["seat_forfeited", "match_abandoned"]);
    expect(snapshot(table).replayed.phase).toBe("finished");
  });

  it("drops the quitter from their resumable matches, not the others'", async () => {
    const table = await seatTable(3);
    await surrender(table, 1);

    expect(await listActiveMatches(table.store, ENVIRONMENT, table.subjects[1])).toEqual([]);
    const others = await listActiveMatches(table.store, ENVIRONMENT, table.subjects[0]);
    expect(others[0].seats[1].forfeited).toBe(true);
  });
});

describe("surrender: retries and rejections", () => {
  it("replays the same key and succeeds unchanged on a second key", async () => {
    const table = await seatTable(3);
    const first = await send(table, 1, { type: "surrender" }, ONES, "quit");
    const replay = await send(table, 1, { type: "surrender" }, ONES, "quit");
    const again = await send(table, 1, { type: "surrender" });

    expect(first.idempotent).toBe(false);
    expect(replay.idempotent).toBe(true);
    expect(again.matchState.status).toBe("active");
    expect(eventTypes(table)).toEqual(["seat_forfeited"]);
  });

  it("is a no-op success on a finished match", async () => {
    const table = await seatTable(2);
    await surrender(table, 0);

    const state = await surrender(table, 1);

    expect(state.winnerOrder).toEqual([1, 0]);
    expect(eventTypes(table)).toEqual(["seat_forfeited", "match_finished"]);
  });

  it("rejects a waiting match and an unseated caller", async () => {
    const store = new InMemoryLudoStore();
    const created = await createMatch(
      store,
      ENVIRONMENT,
      { subject: "host", mode: "classic", seats: 2, idempotencyKey: "create" },
      "room",
    );
    const command = {
      type: "surrender" as const,
      matchId: created.matchState.matchId,
      idempotencyKey: "quit",
    };

    await expect(processCommand(store, ENVIRONMENT, "host", command)).rejects.toBeInstanceOf(
      LudoWrongPhaseError,
    );
    await expect(processCommand(store, ENVIRONMENT, "stranger", command)).rejects.toBeInstanceOf(
      LudoForbiddenSeatError,
    );
  });
});

/** Small seeded PRNG (mulberry32) so a failing run is reproducible. */
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("surrender: replay consistency across random games", () => {
  for (const mode of ["classic", "quick"] as const) {
    for (const seats of [2, 3, 4]) {
      it(`${mode}, ${seats} seats: the event log always rebuilds the played turn`, async () => {
        for (let seed = 1; seed <= 6; seed++) {
          const random = seeded(seed * 100 + seats);
          const dice = new FunctionDiceSource(() => (random() < 0.3 ? 6 : (1 + random() * 6) | 0));
          const table = await seatTable(seats, { mode });
          const quit = new Set<number>();
          for (let step = 0; step < 120; step++) {
            const before = snapshot(table);
            if (before.row.status !== "active") break;
            if (random() < 0.03) {
              const seat = Math.floor(random() * seats);
              await send(table, seat, { type: "surrender" }, dice);
              quit.add(seat);
            } else if (before.row.phase === "awaiting_roll") {
              await send(table, before.row.currentTurnSeat, { type: "roll_dice" }, dice);
            } else {
              const moves = legalMoves(before.replayed);
              const tokenId = moves[Math.floor(random() * moves.length)];
              await send(table, before.row.currentTurnSeat, { type: "move_token", tokenId }, dice);
            }
            const { row, replayed } = snapshot(table);
            const context = `seed ${seed} step ${step}`;
            expect(replayed.phase === "finished", context).toBe(row.status === "finished");
            if (row.status !== "active") continue;
            expect(replayed.players[replayed.currentPlayerIndex].seat, context).toBe(
              row.currentTurnSeat,
            );
            expect(quit.has(row.currentTurnSeat), context).toBe(false);
          }
          const end = snapshot(table);
          if (end.row.status === "finished" && quit.size > 0) {
            const tail = end.replayed.winnerOrder.slice(-quit.size);
            expect(new Set(tail), `seed ${seed}`).toEqual(quit);
          }
        }
      });
    }
  }
});
