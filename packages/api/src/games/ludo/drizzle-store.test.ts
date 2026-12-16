import type { db } from "@repo/db";
import {
  Column,
  is,
  ludoCommands,
  ludoDebugDice,
  ludoEvents,
  ludoMatches,
  ludoMatchmakingTickets,
  ludoPlayers,
  ludoRooms,
  matchDeadlines,
  matchTelemetry,
  Param,
  SQL,
  StringChunk,
} from "@repo/db";
import { describe, expect, it, vi } from "vitest";
import { DrizzleLudoStore } from "./drizzle-store";
import { cancelTicket } from "./matchmaking-service";
import { joinMatch } from "./service";
import {
  LUDO_NO_MATCH_SCOPE,
  LUDO_SEARCHING_TICKETS_SCOPE,
  type LudoState,
  LudoStorageError,
  type LudoStore,
  ludoMatchRosterScope,
  ludoMatchScope,
  ludoRoomScope,
  ludoTicketScope,
} from "./store";

/**
 * Flattens a drizzle `and(eq(col, value), ...)` condition tree into
 * `{ column, value }` pairs by walking the public `queryChunks`/`value`
 * fields drizzle-orm exposes on `SQL`/`StringChunk`/`Param`/`Column`. This
 * is enough to make the fake driver below actually honor `.where(...)`
 * instead of ignoring it, so the optimistic-revision-conflict assertions
 * exercise the real predicate the production code builds.
 */
function extractEqualities(
  condition: unknown,
): Array<{ column: string; value: unknown; anyOf?: unknown[] }> {
  const flat: unknown[] = [];
  const flatten = (chunk: unknown): void => {
    if (is(chunk, SQL)) {
      for (const inner of chunk.queryChunks) flatten(inner);
      return;
    }
    if (is(chunk, StringChunk)) {
      flat.push(chunk.value.join(""));
      return;
    }
    flat.push(chunk);
  };
  flatten(condition);
  const pairs: Array<{ column: string; value: unknown; anyOf?: unknown[] }> = [];
  for (let i = 0; i < flat.length; i += 1) {
    const column = flat[i];
    if (!is(column, Column)) continue;
    const operator = flat[i + 1];
    const value = flat[i + 2];
    if (typeof operator === "string" && operator.trim() === "=" && is(value, Param))
      pairs.push({ column: column.name, value: value.value });
    // `inArray(column, [...])` renders as `column in <array of Params>`.
    if (typeof operator === "string" && operator.trim() === "in" && Array.isArray(value))
      pairs.push({
        column: column.name,
        value: undefined,
        anyOf: value.map((item) => (is(item, Param) ? item.value : item)),
      });
  }
  return pairs;
}

function matchesRow(row: Record<string, unknown>, condition: unknown): boolean {
  return extractEqualities(condition).every(({ column, value, anyOf }) =>
    anyOf ? anyOf.includes(row[toCamel(column)]) : row[toCamel(column)] === value,
  );
}

function toCamel(snake: string): string {
  return snake.replace(/_([a-z0-9])/g, (_match, letter: string) => letter.toUpperCase());
}

type Row = Record<string, unknown>;

class FakeTable {
  readonly rows: Row[] = [];
  constructor(readonly primaryKey: string[]) {}

  key(row: Row): string {
    return this.primaryKey.map((field) => String(row[field])).join("\u0000");
  }
}

class FakeTransaction {
  readonly matches = new FakeTable(["appId", "environment", "matchId"]);
  readonly players = new FakeTable(["appId", "environment", "matchId", "seat"]);
  readonly events = new FakeTable(["appId", "environment", "matchId", "sequence"]);
  readonly commands = new FakeTable(["appId", "environment", "matchId", "idempotencyKey"]);
  readonly tickets = new FakeTable(["appId", "environment", "ticketId"]);
  readonly rooms = new FakeTable(["appId", "environment", "roomCode"]);
  readonly debugDice = new FakeTable(["appId", "environment", "matchId"]);
  /** The match service tables the store writes in the same transaction (deadlines, telemetry). */
  readonly deadlines = new FakeTable(["gameId", "kind", "subjectId"]);
  readonly telemetry = new FakeTable(["id"]);
  /** When set, selecting from the debug-dice table throws it. */
  debugDiceError: unknown = null;

  private tableFor(table: unknown): FakeTable {
    if (table === ludoMatches) return this.matches;
    if (table === ludoPlayers) return this.players;
    if (table === ludoEvents) return this.events;
    if (table === ludoCommands) return this.commands;
    if (table === ludoMatchmakingTickets) return this.tickets;
    if (table === ludoRooms) return this.rooms;
    if (table === ludoDebugDice) return this.debugDice;
    if (table === matchDeadlines) return this.deadlines;
    if (table === matchTelemetry) return this.telemetry;
    throw new Error("unknown ludo table in fake transaction");
  }

  /** Mirrors Drizzle's nested transaction (a savepoint): runs inline. */
  transaction<T>(callback: (transaction: FakeTransaction) => Promise<T>): Promise<T> {
    return callback(this);
  }

  /** Every table a `select` touched, in order (lets a test prove a scoped read skipped one). */
  readonly selectedTables: FakeTable[] = [];

  select() {
    return {
      from: (table: unknown) => ({
        where: async (condition: unknown) => {
          this.selectedTables.push(this.tableFor(table));
          if (table === ludoDebugDice && this.debugDiceError) throw this.debugDiceError;
          return this.tableFor(table).rows.filter((row) => matchesRow(row, condition));
        },
      }),
    };
  }

  insert(table: unknown) {
    const fake = this.tableFor(table);
    return {
      values: (value: Row) => ({
        // Awaitable directly, or with `.returning()` (the inserted rows, so
        // `[]` when the key already existed), like drizzle's builder.
        onConflictDoNothing: () => {
          const insert = (): Row[] => {
            const key = fake.key(value);
            if (fake.rows.some((row) => fake.key(row) === key)) return [];
            fake.rows.push({ ...value });
            return [{ ...value }];
          };
          return {
            returning: async () => insert(),
            // biome-ignore lint/suspicious/noThenProperty: mirrors drizzle's own thenable query builder for this fake.
            then: (resolve: (value: undefined) => void) => {
              insert();
              resolve(undefined);
            },
          };
        },
        onConflictDoUpdate: async ({ set }: { set: Row }) => {
          const key = fake.key(value);
          const existing = fake.rows.find((row) => fake.key(row) === key);
          if (existing) Object.assign(existing, set);
          else fake.rows.push({ ...value });
        },
        // A plain `insert(...).values(...)` with no conflict clause (as
        // used for a brand-new match row) is awaited directly with no
        // method call, exactly like a real drizzle query builder — which
        // is itself thenable. Mirroring that here is what makes `await`
        // work without an explicit execute call.
        // biome-ignore lint/suspicious/noThenProperty: mirrors drizzle's own thenable query builder for this fake.
        then: (resolve: (value: undefined) => void) => {
          fake.rows.push({ ...value });
          resolve(undefined);
        },
      }),
    };
  }

  update(table: unknown) {
    const fake = this.tableFor(table);
    return {
      set: (value: Row) => ({
        where: (condition: unknown) => ({
          returning: async (selection: Record<string, unknown>) => {
            const matched = fake.rows.filter((row) => matchesRow(row, condition));
            for (const row of matched) Object.assign(row, value);
            return matched.map((row) =>
              Object.fromEntries(Object.keys(selection).map((field) => [field, row[field]])),
            );
          },
        }),
      }),
    };
  }

  delete(table: unknown) {
    const fake = this.tableFor(table);
    return {
      where: async (condition: unknown) => {
        const remaining = fake.rows.filter((row) => !matchesRow(row, condition));
        fake.rows.splice(0, fake.rows.length, ...remaining);
      },
    };
  }
}

class FakeDatabase {
  constructor(readonly transactionState = new FakeTransaction()) {}

  transaction<T>(callback: (transaction: FakeTransaction) => Promise<T>): Promise<T> {
    return callback(this.transactionState);
  }
}

function fakeDatabase(state: FakeTransaction): typeof db {
  return new FakeDatabase(state) as unknown as typeof db;
}

/** A row shaped like what the fake table stores, including the `appId`
 * scoping column that lives alongside — but outside — `LudoMatchRow`. */
function seedMatchRow(overrides: Partial<LudoState["matches"][number]> = {}): Row {
  return { appId: "ludo", ...baseMatch(overrides) };
}

function baseMatch(overrides: Partial<LudoState["matches"][number]> = {}) {
  return {
    matchId: "match_1",
    environment: "debug" as const,
    mode: "classic" as const,
    status: "active",
    seatCount: 4,
    rulesVersion: "ludo.v1",
    currentTurnSeat: 0,
    phase: "awaiting_roll",
    sixStreak: 0,
    turnDeadlineAt: null,
    revision: 0,
    matchOrigin: "direct" as const,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("Drizzle Ludo persistence", () => {
  it("reads an empty environment without creating any rows", async () => {
    const fake = new FakeTransaction();
    const store = new DrizzleLudoStore(fakeDatabase(fake));
    const state = await store.read("debug", async (current) => current);
    expect(state.matches).toHaveLength(0);
    expect(fake.matches.rows).toHaveLength(0);
  });

  it("inserts a new match as a single targeted row", async () => {
    const fake = new FakeTransaction();
    const store = new DrizzleLudoStore(fakeDatabase(fake));
    await store.transact("debug", async (state) => {
      state.matches.push(baseMatch());
      return undefined;
    });
    expect(fake.matches.rows).toHaveLength(1);
    expect(fake.matches.rows[0]?.matchId).toBe("match_1");
  });

  it("upserts only the changed match row while leaving other tables untouched", async () => {
    const fake = new FakeTransaction();
    const store = new DrizzleLudoStore(fakeDatabase(fake));
    await store.transact("debug", async (state) => {
      state.matches.push(baseMatch());
      state.players.push({
        matchId: "match_1",
        environment: "debug",
        seat: 0,
        subject: "user-1",
        isBot: false,
        botDifficulty: null,
        displayNameCache: "Ada",
        connectedAt: null,
        missCount: 0,
      });
      return undefined;
    });
    await store.transact("debug", async (state) => {
      const match = state.matches.find((candidate) => candidate.matchId === "match_1");
      if (match) {
        match.currentTurnSeat = 1;
        match.revision += 1;
      }
      return undefined;
    });
    expect(fake.matches.rows).toHaveLength(1);
    expect(fake.matches.rows[0]?.currentTurnSeat).toBe(1);
    expect(fake.matches.rows[0]?.revision).toBe(1);
    // The untouched player row was never rewritten.
    expect(fake.players.rows).toHaveLength(1);
  });

  it("rejects a match update whose revision was already advanced by another writer", async () => {
    const fake = new FakeTransaction();
    fake.matches.rows.push(seedMatchRow({ revision: 5 }));
    const store = new DrizzleLudoStore(fakeDatabase(fake));
    // Simulate a racing writer bumping the row to revision 6 between this
    // store's read and its write by mutating the fake table directly.
    await expect(
      store.transact("debug", async (state) => {
        const match = state.matches.find((candidate) => candidate.matchId === "match_1");
        if (match) {
          const raced = fake.matches.rows.find((row) => row.matchId === "match_1");
          if (raced) raced.revision = 6;
          match.revision = 6;
          match.currentTurnSeat = 2;
        }
        return undefined;
      }),
    ).rejects.toThrow(/modified by another writer/);
  });

  it("does not persist any row when the operation throws", async () => {
    const fake = new FakeTransaction();
    const store = new DrizzleLudoStore(fakeDatabase(fake));
    await store.transact("debug", async (state) => {
      state.matches.push(baseMatch());
      return undefined;
    });
    await expect(
      store.transact("debug", async (state) => {
        state.matches.push(baseMatch({ matchId: "match_2" }));
        throw new Error("operation failed");
      }),
    ).rejects.toThrow("operation failed");
    // Because the throw happens inside the `operation` callback, before
    // any sync* call runs, the fake never observes the second match.
    expect(fake.matches.rows.map((row) => row.matchId)).toEqual(["match_1"]);
  });

  it("keeps app/environment scopes isolated for the same matchId", async () => {
    const fake = new FakeTransaction();
    const store = new DrizzleLudoStore(fakeDatabase(fake));
    await store.transact("debug", async (state) => {
      state.matches.push(baseMatch({ matchOrigin: "matchmaking" }));
      return undefined;
    });
    const staging = await store.read("staging", async (state) => state.matches);
    expect(staging).toHaveLength(0);
    const debug = await store.read("debug", async (state) => state.matches);
    expect(debug).toHaveLength(1);
  });

  it("appends events without rewriting earlier sequence rows", async () => {
    const fake = new FakeTransaction();
    const store = new DrizzleLudoStore(fakeDatabase(fake));
    await store.transact("debug", async (state) => {
      state.events.push({
        matchId: "match_1",
        environment: "debug",
        sequence: 1,
        eventType: "player_joined",
        payload: { seat: 0 },
        createdAt: "2026-01-01T00:00:00.000Z",
      });
      return undefined;
    });
    await store.transact("debug", async (state) => {
      state.events.push({
        matchId: "match_1",
        environment: "debug",
        sequence: 2,
        eventType: "dice_rolled",
        payload: { seat: 0, roll: 4 },
        createdAt: "2026-01-01T00:00:01.000Z",
      });
      return undefined;
    });
    expect(fake.events.rows).toHaveLength(2);
    expect(fake.events.rows[0]?.payload).toEqual({ seat: 0 });
  });

  it("short-circuits a repeated idempotency key instead of overwriting the ledger", async () => {
    const fake = new FakeTransaction();
    const store = new DrizzleLudoStore(fakeDatabase(fake));
    await store.transact("debug", async (state) => {
      state.commands.push({
        matchId: "match_1",
        environment: "debug",
        idempotencyKey: "cmd-1",
        commandType: "roll_dice",
        resultSummary: { roll: 4 },
        createdAt: "2026-01-01T00:00:00.000Z",
      });
      return undefined;
    });
    await store.transact("debug", async (state) => {
      // A caller replaying the same idempotency key would find the
      // existing row already present and skip re-executing; the store
      // still receives the same row unchanged.
      state.commands.push({
        matchId: "match_1",
        environment: "debug",
        idempotencyKey: "cmd-1",
        commandType: "roll_dice",
        resultSummary: { roll: 4 },
        createdAt: "2026-01-01T00:00:00.000Z",
      });
      return undefined;
    });
    expect(fake.commands.rows).toHaveLength(1);
    expect(fake.commands.rows[0]?.resultSummary).toEqual({ roll: 4 });
  });

  it("throws LudoStorageError as the conflict error type", async () => {
    const fake = new FakeTransaction();
    fake.matches.rows.push(seedMatchRow({ revision: 1 }));
    const store = new DrizzleLudoStore(fakeDatabase(fake));
    let caught: unknown;
    try {
      await store.transact("debug", async (state) => {
        const match = state.matches.find((candidate) => candidate.matchId === "match_1");
        if (match) {
          const raced = fake.matches.rows.find((row) => row.matchId === "match_1");
          if (raced) raced.revision = 2;
          match.revision = 2;
        }
        return undefined;
      });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(LudoStorageError);
    expect((caught as LudoStorageError).code).toBe("ludo_match_conflict");
  });

  it("persists the debug scripted-dice queue for debug/staging and deletes it when drained", async () => {
    const fake = new FakeTransaction();
    const store = new DrizzleLudoStore(fakeDatabase(fake));
    await store.transact("debug", async (state) => {
      state.matches.push(baseMatch());
      state.debugDice = [
        {
          matchId: "match_1",
          environment: "debug",
          values: [6, 3],
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
      ];
      return undefined;
    });
    expect(fake.debugDice.rows).toHaveLength(1);
    expect(fake.debugDice.rows[0]?.values).toEqual([6, 3]);
    await store.transact("debug", async (state) => {
      expect(state.debugDice?.[0]?.values).toEqual([6, 3]);
      state.debugDice = [];
      return undefined;
    });
    expect(fake.debugDice.rows).toHaveLength(0);
  });

  it("never reads or writes the debug-dice table for production", async () => {
    const fake = new FakeTransaction();
    // A row that somehow exists for production must be invisible to the store.
    fake.debugDice.rows.push({
      appId: "ludo",
      environment: "production",
      matchId: "match_1",
      values: [6, 6],
      updatedAt: "2026-01-01T00:00:00.000Z",
    });
    const store = new DrizzleLudoStore(fakeDatabase(fake));
    const state = await store.read("production", async (current) => current);
    expect(state.debugDice).toEqual([]);
    await store.transact("production", async (current) => {
      current.debugDice = [
        {
          matchId: "match_2",
          environment: "production",
          values: [1],
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
      ];
      return undefined;
    });
    expect(fake.debugDice.rows).toHaveLength(1);
    expect(fake.debugDice.rows[0]?.matchId).toBe("match_1");
  });

  it("treats a missing ludo_debug_dice table (migration 0012 not applied yet) as an empty queue", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const fake = new FakeTransaction();
    fake.debugDiceError = Object.assign(new Error('relation "ludo_debug_dice" does not exist'), {
      code: "42P01",
    });
    const store = new DrizzleLudoStore(fakeDatabase(fake));
    const state = await store.read("debug", async (current) => current);
    expect(state.debugDice).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);

    // Any other failure is still a failure.
    fake.debugDiceError = new Error("connection reset");
    await expect(store.read("staging", async (current) => current)).rejects.toThrow(
      "connection reset",
    );
    warn.mockRestore();
  });

  describe("scoped reads (ludo-e2e r4: whole-environment loads)", () => {
    function seedTwoMatches(fake: FakeTransaction): void {
      for (const matchId of ["match_1", "match_2"]) {
        fake.matches.rows.push(seedMatchRow({ matchId }));
        for (const sequence of [0, 1]) {
          fake.events.rows.push({
            appId: "ludo",
            environment: "debug",
            matchId,
            sequence,
            eventType: "dice_rolled",
            payload: { seat: 0, roll: 3 },
            createdAt: new Date("2026-01-01T00:00:00.000Z"),
          });
        }
        fake.commands.rows.push({
          appId: "ludo",
          environment: "debug",
          matchId,
          idempotencyKey: `k-${matchId}`,
          commandType: "roll_dice",
          resultSummary: {},
          createdAt: new Date("2026-01-01T00:00:00.000Z"),
        });
        fake.debugDice.rows.push({
          appId: "ludo",
          environment: "debug",
          matchId,
          values: [6],
          updatedAt: new Date("2026-01-01T00:00:00.000Z"),
        });
      }
    }

    it("a match scope loads only that match's rows, events, commands and dice", async () => {
      const fake = new FakeTransaction();
      seedTwoMatches(fake);
      for (const matchId of ["match_1", "match_2"]) {
        fake.players.rows.push({
          appId: "ludo",
          environment: "debug",
          matchId,
          seat: 0,
          subject: `uid-${matchId}`,
          isBot: false,
          botDifficulty: null,
          displayNameCache: null,
          connectedAt: null,
          missCount: 0,
        });
      }
      const store = new DrizzleLudoStore(fakeDatabase(fake));
      const state = await store.read(
        "debug",
        async (current) => current,
        ludoMatchScope("match_2"),
      );
      expect(state.matches.map((m) => m.matchId)).toEqual(["match_2"]);
      expect(state.players.map((p) => p.matchId)).toEqual(["match_2"]);
      expect(new Set(state.events.map((e) => e.matchId))).toEqual(new Set(["match_2"]));
      expect(state.events).toHaveLength(2);
      expect(state.commands.map((c) => c.matchId)).toEqual(["match_2"]);
      expect(state.debugDice?.map((d) => d.matchId)).toEqual(["match_2"]);
    });

    it("a command-key scope loads only those commands and, rows-only, no match rows", async () => {
      const fake = new FakeTransaction();
      seedTwoMatches(fake);
      const store = new DrizzleLudoStore(fakeDatabase(fake));
      const state = await store.read("debug", async (current) => current, {
        matchIds: [],
        commandKeys: ["k-match_1"],
        matchRowsOnly: true,
      });
      expect(state.commands.map((c) => c.idempotencyKey)).toEqual(["k-match_1"]);
      expect(state.matches).toEqual([]);
      expect(state.events).toEqual([]);
      expect(fake.selectedTables).not.toContain(fake.matches);
      expect(fake.selectedTables).not.toContain(fake.events);
    });

    it("the empty scope never queries events, commands or dice at all", async () => {
      const fake = new FakeTransaction();
      seedTwoMatches(fake);
      const store = new DrizzleLudoStore(fakeDatabase(fake));
      const state = await store.read("debug", async (current) => current, LUDO_NO_MATCH_SCOPE);
      expect(state.events).toEqual([]);
      expect(state.commands).toEqual([]);
      expect(state.debugDice).toEqual([]);
      expect(fake.selectedTables).not.toContain(fake.events);
      expect(fake.selectedTables).not.toContain(fake.commands);
      expect(fake.selectedTables).not.toContain(fake.debugDice);
    });

    it("a scoped transact appends to its match and never touches out-of-scope rows", async () => {
      const fake = new FakeTransaction();
      seedTwoMatches(fake);
      const store = new DrizzleLudoStore(fakeDatabase(fake));
      await store.transact(
        "debug",
        async (state) => {
          state.events.push({
            matchId: "match_1",
            environment: "debug",
            sequence: 2,
            eventType: "token_moved",
            payload: { seat: 0 },
            createdAt: "2026-01-01T00:00:02.000Z",
          });
          // Draining the scoped dice queue deletes only that match's row.
          state.debugDice = [];
          return undefined;
        },
        ludoMatchScope("match_1"),
      );
      expect(fake.events.rows.filter((r) => r.matchId === "match_1")).toHaveLength(3);
      expect(fake.events.rows.filter((r) => r.matchId === "match_2")).toHaveLength(2);
      expect(fake.commands.rows).toHaveLength(2);
      expect(fake.debugDice.rows.map((r) => r.matchId)).toEqual(["match_2"]);
      // The other match's row was never loaded, so it can never be deleted.
      expect(fake.matches.rows.map((r) => r.matchId).sort()).toEqual(["match_1", "match_2"]);
    });

    function seedRoomAndTicket(fake: FakeTransaction): void {
      const at = new Date("2026-01-01T00:00:00.000Z");
      for (const [roomCode, matchId] of [
        ["ROOM01", "match_1"],
        ["ROOM02", null],
      ] as const)
        fake.rooms.rows.push({
          ...{ appId: "ludo", environment: "debug", roomCode, ownerSubject: `owner-${roomCode}` },
          ...{ mode: "classic", seatTarget: 2, matchId, coinTier: null },
          ...{ createdAt: at, expiresAt: at },
        });
      fake.tickets.rows.push({
        ...{ appId: "ludo", environment: "debug", ticketId: "t1", subject: "uid-1" },
        ...{ mode: "classic", seatTarget: 2, status: "matched", matchedMatchId: "match_1" },
        ...{ coinTier: null, createdAt: at, expiresAt: at },
      });
    }

    it("a room scope queries only ludo_rooms, by code", async () => {
      const fake = new FakeTransaction();
      seedTwoMatches(fake);
      seedRoomAndTicket(fake);
      const store = new DrizzleLudoStore(fakeDatabase(fake));
      const state = await store.read("debug", async (s) => s, ludoRoomScope(["ROOM02"]));
      expect(state.rooms.map((r) => r.roomCode)).toEqual(["ROOM02"]);
      expect(fake.selectedTables).toEqual([fake.rooms]);
    });

    describe("ticket scopes", () => {
      function seedTickets(fake: FakeTransaction): void {
        seedTwoMatches(fake);
        seedRoomAndTicket(fake);
        const at = new Date("2026-01-01T00:00:00.000Z");
        for (const [ticketId, subject, status] of [
          ["t_search_a", "uid-a", "searching"],
          ["t_search_b", "uid-b", "searching"],
          ["t_done_a", "uid-a", "cancelled"],
        ] as const)
          fake.tickets.rows.push({
            ...{ appId: "ludo", environment: "debug", ticketId, subject, status },
            ...{ mode: "classic", seatTarget: 2, matchedMatchId: null, coinTier: null },
            ...{ createdAt: at, expiresAt: at },
          });
      }

      it("a read by ticket id queries only ludo_matchmaking_tickets, by id", async () => {
        const fake = new FakeTransaction();
        seedTickets(fake);
        const store = new DrizzleLudoStore(fakeDatabase(fake));
        const state = await store.read("debug", async (s) => s, ludoTicketScope(["t_done_a"]));
        expect(state.matchmakingTickets.map((t) => t.ticketId)).toEqual(["t_done_a"]);
        expect(state.matches).toEqual([]);
        expect(state.players).toEqual([]);
        expect(state.events).toEqual([]);
        expect(state.commands).toEqual([]);
        expect(state.rooms).toEqual([]);
        expect(state.debugDice).toEqual([]);
        expect(fake.selectedTables).toEqual([fake.tickets]);
      });

      it("a read by subject returns only that subject's searching tickets", async () => {
        const fake = new FakeTransaction();
        seedTickets(fake);
        const store = new DrizzleLudoStore(fakeDatabase(fake));
        const state = await store.read("debug", async (s) => s, ludoTicketScope([], ["uid-a"]));
        expect(state.matchmakingTickets.map((t) => t.ticketId)).toEqual(["t_search_a"]);
        expect(fake.selectedTables).toEqual([fake.tickets]);
      });

      it("the searching-tickets scope returns searching tickets only, from one table", async () => {
        const fake = new FakeTransaction();
        seedTickets(fake);
        const store = new DrizzleLudoStore(fakeDatabase(fake));
        const state = await store.read("debug", async (s) => s, LUDO_SEARCHING_TICKETS_SCOPE);
        expect(state.matchmakingTickets.map((t) => t.ticketId).sort()).toEqual([
          "t_search_a",
          "t_search_b",
        ]);
        expect(state.matches).toEqual([]);
        expect(fake.selectedTables).toEqual([fake.tickets]);
      });

      it("a ticket-scoped transact loads and writes only ticket rows", async () => {
        const fake = new FakeTransaction();
        seedTickets(fake);
        const store = new DrizzleLudoStore(fakeDatabase(fake));
        await store.transact(
          "debug",
          async (state) => {
            const row = state.matchmakingTickets.find((t) => t.ticketId === "t_search_a");
            if (row) row.status = "cancelled";
            return undefined;
          },
          ludoTicketScope(["t_search_a"], ["uid-a"]),
        );
        expect(fake.selectedTables.every((table) => table === fake.tickets)).toBe(true);
        expect(fake.matches.rows.map((r) => r.matchId).sort()).toEqual(["match_1", "match_2"]);
        expect(fake.tickets.rows.find((r) => r.ticketId === "t_search_a")).toMatchObject({
          status: "cancelled",
        });
      });
    });

    it("a roster scope skips tickets, rooms and debug dice", async () => {
      const fake = new FakeTransaction();
      seedTwoMatches(fake);
      seedRoomAndTicket(fake);
      const store = new DrizzleLudoStore(fakeDatabase(fake));
      const state = await store.read("debug", async (s) => s, ludoMatchRosterScope("match_1"));
      expect(state.matches.map((m) => m.matchId)).toEqual(["match_1"]);
      expect(state.commands.map((c) => c.matchId)).toEqual(["match_1"]);
      expect(state.rooms).toEqual([]);
      expect(state.matchmakingTickets).toEqual([]);
      expect(state.debugDice).toEqual([]);
      for (const table of [fake.rooms, fake.tickets, fake.debugDice])
        expect(fake.selectedTables).not.toContain(table);
    });
  });

  describe("concurrent joins of the same non-final seat", () => {
    const player = (seat: number, subject: string) => ({
      ...{ appId: "ludo", environment: "debug", matchId: "m3", seat, subject, isBot: false },
      ...{ botDifficulty: null, displayNameCache: null, connectedAt: null, missCount: 0 },
    });

    it("never overwrites the seat another join committed; the loser retries the next seat", async () => {
      const fake = new FakeTransaction();
      fake.matches.rows.push(seedMatchRow({ matchId: "m3", status: "waiting", seatCount: 3 }));
      fake.players.rows.push(player(0, "host"));
      const inner = new DrizzleLudoStore(fakeDatabase(fake));
      let raced = false;
      // A rival join commits seat 1 after this join read the roster but
      // before it wrote: exactly the window two concurrent joins share.
      const racing: LudoStore = {
        read: (environment, operation, scope) => inner.read(environment, operation, scope),
        tryWithLock: (environment, name, operation) =>
          inner.tryWithLock(environment, name, operation),
        transact: (environment, operation, scope) =>
          inner.transact(
            environment,
            async (state) => {
              const result = await operation(state);
              if (!raced) fake.players.rows.push(player(1, "rival"));
              raced = true;
              return result;
            },
            scope,
          ),
      };
      const joined = await joinMatch(racing, "debug", {
        subject: "guest",
        matchId: "m3",
        idempotencyKey: "guest-join",
      });
      const seats = fake.players.rows.map((r) => [r.seat, r.subject]);
      expect(seats).toEqual([
        [0, "host"],
        [1, "rival"],
        [2, "guest"],
      ]);
      expect(joined.matchState.status).toBe("active");
      expect(fake.commands.rows.map((r) => r.resultSummary)).toEqual([{ seat: 2 }]);
    });

    it("raises a match conflict instead of upserting over a taken seat", async () => {
      const fake = new FakeTransaction();
      fake.matches.rows.push(seedMatchRow({ matchId: "m3", status: "waiting", seatCount: 3 }));
      const store = new DrizzleLudoStore(fakeDatabase(fake));
      const attempt = store.transact("debug", async (state) => {
        fake.players.rows.push(player(1, "rival"));
        state.players.push({ ...player(1, "guest"), environment: "debug" });
        return undefined;
      });
      await expect(attempt).rejects.toMatchObject({ code: "ludo_match_conflict" });
      expect(fake.players.rows.map((r) => r.subject)).toEqual(["rival"]);
    });
  });

  describe("matchmaking ticket rows (create-retry race)", () => {
    const ticket = (overrides: Partial<LudoState["matchmakingTickets"][number]> = {}) => ({
      ticketId: "ticket_1",
      environment: "debug" as const,
      subject: "uid-1",
      mode: "classic" as const,
      seatTarget: 2,
      status: "searching" as const,
      matchedMatchId: null,
      coinTier: "low" as const,
      createdAt: "2026-01-01T00:00:00.000Z",
      expiresAt: "2026-01-01T00:05:00.000Z",
      ...overrides,
    });

    it("never resets a ticket a concurrent create already inserted and matched", async () => {
      const fake = new FakeTransaction();
      const store = new DrizzleLudoStore(fakeDatabase(fake));
      await store.transact(
        "debug",
        async (state) => {
          // This transaction saw no ticket and creates one...
          state.matchmakingTickets.push(ticket());
          // ...while a retry with the same derived id committed first and its
          // inline pairing already matched it.
          fake.tickets.rows.push({
            appId: "ludo",
            ...ticket({ status: "matched", matchedMatchId: "match_9" }),
          });
          return undefined;
        },
        LUDO_NO_MATCH_SCOPE,
      );
      expect(fake.tickets.rows).toHaveLength(1);
      expect(fake.tickets.rows[0]).toMatchObject({ status: "matched", matchedMatchId: "match_9" });
    });

    it("still writes a ticket row this transaction really changed", async () => {
      const fake = new FakeTransaction();
      fake.tickets.rows.push({ appId: "ludo", ...ticket() });
      const store = new DrizzleLudoStore(fakeDatabase(fake));
      await store.transact(
        "debug",
        async (state) => {
          const row = state.matchmakingTickets.find((t) => t.ticketId === "ticket_1");
          if (row) row.status = "cancelled";
          return undefined;
        },
        LUDO_NO_MATCH_SCOPE,
      );
      expect(fake.tickets.rows[0]).toMatchObject({ status: "cancelled" });
    });

    it("never overwrites a ticket a sweep matched after this transaction read it as searching", async () => {
      const fake = new FakeTransaction();
      fake.tickets.rows.push({ appId: "ludo", ...ticket() });
      const store = new DrizzleLudoStore(fakeDatabase(fake));
      await store.transact(
        "debug",
        async (state) => {
          const row = state.matchmakingTickets.find((t) => t.ticketId === "ticket_1");
          // A sweep seats the player after the read and before this write.
          const stored = fake.tickets.rows[0];
          if (stored) Object.assign(stored, { status: "matched", matchedMatchId: "match_9" });
          if (row) row.status = "cancelled";
          return undefined;
        },
        LUDO_NO_MATCH_SCOPE,
      );
      expect(fake.tickets.rows[0]).toMatchObject({ status: "matched", matchedMatchId: "match_9" });
    });

    it("cancel of a ticket a sweep matched meanwhile answers the stored matched ticket", async () => {
      const fake = new FakeTransaction();
      fake.tickets.rows.push({ appId: "ludo", ...ticket() });
      const base = new DrizzleLudoStore(fakeDatabase(fake));
      // A sweep seats the player between this transaction's read and its write.
      const racing: LudoStore = {
        read: (environment, operation, scope) => base.read(environment, operation, scope),
        tryWithLock: (environment, name, operation) =>
          base.tryWithLock(environment, name, operation),
        transact: (environment, operation, scope) =>
          base.transact(
            environment,
            async (state) => {
              const stored = fake.tickets.rows[0];
              if (stored) Object.assign(stored, { status: "matched", matchedMatchId: "match_9" });
              return operation(state);
            },
            scope,
          ),
      };
      const result = await cancelTicket(racing, "debug", "uid-1", "ticket_1");
      expect(result.ticket).toMatchObject({ status: "matched", matchedMatchId: "match_9" });
      expect(fake.tickets.rows[0]).toMatchObject({ status: "matched", matchedMatchId: "match_9" });
      // The lost cancel leaves no `ticket_cancelled` telemetry behind.
      expect(fake.telemetry.rows.map((row) => row.event)).not.toContain("ticket_cancelled");
    });

    it("a cancel nothing raced answers cancelled", async () => {
      const fake = new FakeTransaction();
      fake.tickets.rows.push({ appId: "ludo", ...ticket() });
      const store = new DrizzleLudoStore(fakeDatabase(fake));
      const result = await cancelTicket(store, "debug", "uid-1", "ticket_1");
      expect(result.ticket).toMatchObject({ status: "cancelled", matchedMatchId: null });
      expect(fake.tickets.rows[0]).toMatchObject({ status: "cancelled" });
      expect(fake.telemetry.rows.map((row) => row.event)).toContain("ticket_cancelled");
    });

    it("inserts a brand-new ticket row", async () => {
      const fake = new FakeTransaction();
      const store = new DrizzleLudoStore(fakeDatabase(fake));
      await store.transact(
        "debug",
        async (state) => {
          state.matchmakingTickets.push(ticket());
          return undefined;
        },
        LUDO_NO_MATCH_SCOPE,
      );
      expect(fake.tickets.rows).toHaveLength(1);
      expect(fake.tickets.rows[0]).toMatchObject({ status: "searching", coinTier: "low" });
    });
  });
});
