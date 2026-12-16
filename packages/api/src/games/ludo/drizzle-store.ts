import {
  and,
  db,
  eq,
  inArray,
  ludoCommands,
  ludoDebugDice,
  ludoEvents,
  ludoMatches,
  ludoMatchmakingTickets,
  ludoPlayers,
  ludoRooms,
  or,
  type SQL,
  sql,
} from "@repo/db";
import type { LudoEnvironment } from "./contracts";
import { selectSeatedMatchIds } from "./drizzle-seated-matches";
import { isSearchingSubjectViolation, LudoTicketConflictError } from "./errors";
import {
  LUDO_STATE_SCHEMA_VERSION,
  LUDO_STORE_APP_ID,
  type LudoCommandRow,
  type LudoDebugDiceRow,
  type LudoEventRow,
  type LudoLockResult,
  type LudoMatchmakingTicketRow,
  type LudoMatchRow,
  type LudoPlayerRow,
  type LudoRoomRow,
  type LudoState,
  type LudoStateScope,
  LudoStorageError,
  type LudoStore,
} from "./store";

type LudoDrizzleTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Targeted per-row Drizzle implementation of `LudoStore`.
 *
 * Unlike Merge Relay's original whole-scope read-and-rewrite, every table
 * here is written to directly, keyed by its own primary key, inside a
 * single transaction per `transact()` call: only rows that actually
 * changed are upserted, and only rows that disappeared from the working
 * state are deleted. `ludo_matches` additionally carries a revision guard
 * on its update so a concurrent writer that raced past the read gets a
 * conflict instead of silently clobbering the other writer's change.
 */
export class DrizzleLudoStore implements LudoStore {
  constructor(private readonly database: typeof db = db) {}

  async read<T>(
    environment: LudoEnvironment,
    operation: (state: LudoState) => Promise<T>,
    scope?: LudoStateScope,
  ): Promise<T> {
    return this.database.transaction(async (transaction) => {
      const state = await selectState(transaction, environment, scope);
      return operation(state);
    });
  }

  /**
   * With a `scope`, `before` holds only the scoped matches' events,
   * commands and debug-dice rows, so the diff below only ever inserts new
   * rows (events/commands are append-only) or upserts/deletes scoped
   * debug-dice rows: out-of-scope rows are never seen, hence never touched.
   */
  async transact<T>(
    environment: LudoEnvironment,
    operation: (state: LudoState) => Promise<T>,
    scope?: LudoStateScope,
  ): Promise<T> {
    return this.database.transaction(async (transaction) => {
      const before = await selectState(transaction, environment, scope);
      const working = cloneState(before);
      const result = await operation(working);
      await syncMatches(transaction, environment, before.matches, working.matches);
      await syncPlayers(transaction, environment, before.players, working.players);
      await syncEvents(transaction, environment, before.events, working.events);
      await syncCommands(transaction, environment, before.commands, working.commands);
      await syncTickets(
        transaction,
        environment,
        before.matchmakingTickets,
        working.matchmakingTickets,
      );
      await syncRooms(transaction, environment, before.rooms, working.rooms);
      if (environment !== "production") {
        await syncDebugDice(
          transaction,
          environment,
          before.debugDice ?? [],
          working.debugDice ?? [],
        );
      }
      return result;
    });
  }
  /**
   * `pg_try_advisory_xact_lock` on `hashtext(app:environment:name)`, held by
   * an otherwise idle transaction for as long as `operation` runs (its own
   * queries use other pool connections). Transaction-scoped, so the lock is
   * released on commit/rollback even if this instance dies mid-operation,
   * and it is safe behind a transaction-mode connection pooler. No table or
   * DDL is involved.
   */
  async tryWithLock<T>(
    environment: LudoEnvironment,
    name: string,
    operation: () => Promise<T>,
  ): Promise<LudoLockResult<T>> {
    const lockKey = `${LUDO_STORE_APP_ID}:${environment}:${name}`;
    return this.database.transaction(async (transaction) => {
      const rows = (await transaction.execute(
        sql`SELECT pg_try_advisory_xact_lock(hashtext(${lockKey})::bigint) AS locked`,
      )) as unknown as Array<{ locked: boolean }>;
      if (rows[0]?.locked !== true) return { acquired: false } as const;
      return { acquired: true, value: await operation() } as const;
    });
  }
}

function cloneState(state: LudoState): LudoState {
  return JSON.parse(JSON.stringify(state)) as LudoState;
}

async function selectState(
  transaction: LudoDrizzleTransaction,
  environment: LudoEnvironment,
  scope?: LudoStateScope,
): Promise<LudoState> {
  const matchIds = scope ? Array.from(new Set(scope.matchIds)) : null;
  const commandKeys = scope ? Array.from(new Set(scope.commandKeys ?? [])) : [];
  const noMatchRows = matchIds !== null && matchIds.length === 0;
  // `matchRowsOnly` with no match ids: no match-keyed row is visible at all.
  const rowsOnly = scope?.matchRowsOnly === true;
  // `seatedIn` adds the match/player rows of the caller's own live matches,
  // found through the `ludo_players` subject index before anything else loads.
  const seatedIds =
    rowsOnly && scope?.seatedIn
      ? await selectSeatedMatchIds(transaction, environment, scope.seatedIn)
      : [];
  const noRosterRows = rowsOnly && noMatchRows && seatedIds.length === 0;
  const eventsWhere = and(
    eq(ludoEvents.appId, LUDO_STORE_APP_ID),
    eq(ludoEvents.environment, environment),
    matchIds ? inArray(ludoEvents.matchId, matchIds) : undefined,
  );
  const commandScope =
    matchIds === null
      ? undefined
      : commandKeys.length === 0
        ? inArray(ludoCommands.matchId, matchIds)
        : matchIds.length === 0
          ? inArray(ludoCommands.idempotencyKey, commandKeys)
          : or(
              inArray(ludoCommands.matchId, matchIds),
              inArray(ludoCommands.idempotencyKey, commandKeys),
            );
  const commandsWhere = and(
    eq(ludoCommands.appId, LUDO_STORE_APP_ID),
    eq(ludoCommands.environment, environment),
    commandScope,
  );
  const noCommandRows = noMatchRows && commandKeys.length === 0;
  const rowScope = rowsOnly && matchIds ? matchIds : null;
  const rosterScope = rowScope ? Array.from(new Set([...rowScope, ...seatedIds])) : null;
  const tablesOnly = scope?.matchTablesOnly === true;
  const roomsWhere = scopedRoomsWhere(scope, rowScope);
  const [matches, players, events, commands, matchmakingTickets, rooms] = await Promise.all([
    noRosterRows
      ? Promise.resolve([])
      : transaction
          .select()
          .from(ludoMatches)
          .where(
            and(
              eq(ludoMatches.appId, LUDO_STORE_APP_ID),
              eq(ludoMatches.environment, environment),
              rosterScope ? inArray(ludoMatches.matchId, rosterScope) : undefined,
            ),
          ),
    noRosterRows
      ? Promise.resolve([])
      : transaction
          .select()
          .from(ludoPlayers)
          .where(
            and(
              eq(ludoPlayers.appId, LUDO_STORE_APP_ID),
              eq(ludoPlayers.environment, environment),
              rosterScope ? inArray(ludoPlayers.matchId, rosterScope) : undefined,
            ),
          ),
    noMatchRows ? Promise.resolve([]) : transaction.select().from(ludoEvents).where(eventsWhere),
    noCommandRows
      ? Promise.resolve([])
      : transaction.select().from(ludoCommands).where(commandsWhere),
    noRosterRows || tablesOnly
      ? Promise.resolve([])
      : transaction
          .select()
          .from(ludoMatchmakingTickets)
          .where(
            and(
              eq(ludoMatchmakingTickets.appId, LUDO_STORE_APP_ID),
              eq(ludoMatchmakingTickets.environment, environment),
              rowScope ? inArray(ludoMatchmakingTickets.matchedMatchId, rowScope) : undefined,
            ),
          ),
    roomsWhere === null
      ? Promise.resolve([])
      : transaction
          .select()
          .from(ludoRooms)
          .where(
            and(
              eq(ludoRooms.appId, LUDO_STORE_APP_ID),
              eq(ludoRooms.environment, environment),
              roomsWhere,
            ),
          ),
  ]);
  // The scripted-dice table is DEBUG/STAGING-ONLY: production never reads (or
  // writes) it, so a production deploy cannot even be affected by a missing
  // `ludo_debug_dice` migration.
  const debugDice =
    environment === "production" || noMatchRows || tablesOnly
      ? []
      : await selectDebugDice(transaction, environment, matchIds);
  return {
    schemaVersion: LUDO_STATE_SCHEMA_VERSION,
    matches: matches.map(rowToMatch),
    players: players.map(rowToPlayer),
    events: events.map(rowToEvent),
    commands: commands.map(rowToCommand),
    matchmakingTickets: matchmakingTickets.map(rowToTicket),
    rooms: rooms.map(rowToRoom),
    debugDice,
  };
}

/**
 * The extra `ludo_rooms` filter for `scope` (`undefined`: every room of the
 * environment), or `null` when the scope loads no room at all. Mirrors
 * `isRoomInScope`: rooms named by code or owner, plus (unless
 * `matchTablesOnly`) the rooms bound to the scoped matches.
 */
function scopedRoomsWhere(
  scope: LudoStateScope | undefined,
  rowScope: readonly string[] | null,
): SQL | undefined | null {
  if (!scope) return undefined;
  const codes = Array.from(new Set(scope.roomCodes ?? []));
  const owners = Array.from(new Set(scope.roomOwners ?? []));
  const named = [
    codes.length > 0 ? inArray(ludoRooms.roomCode, codes) : undefined,
    owners.length > 0 ? inArray(ludoRooms.ownerSubject, owners) : undefined,
  ];
  if (scope.matchTablesOnly) {
    const conditions = named.filter((condition) => condition !== undefined);
    return conditions.length === 0 ? null : (or(...conditions) ?? null);
  }
  if (!scope.matchRowsOnly) return undefined;
  const byMatch =
    rowScope && rowScope.length > 0 ? inArray(ludoRooms.matchId, [...rowScope]) : undefined;
  const conditions = [byMatch, ...named].filter((condition) => condition !== undefined);
  return conditions.length === 0 ? null : (or(...conditions) ?? null);
}

/** PostgreSQL `undefined_table` (SQLSTATE 42P01), possibly wrapped in a cause. */
function isUndefinedTableError(error: unknown): boolean {
  for (let current = error, depth = 0; current && depth < 4; depth += 1) {
    if ((current as { code?: unknown }).code === "42P01") return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

/**
 * Reads the debug/staging scripted-dice queues inside a savepoint. When
 * migration 0012 (`ludo_debug_dice`) has not been applied yet, deploying this
 * code first must not take every debug/staging request down with it (the
 * failed SELECT would otherwise abort the whole transaction and surface as a
 * 503 `ludo_unavailable`): the queue is then simply empty. The savepoint keeps
 * the surrounding transaction usable after the failed statement. Writing a
 * queue (admin dice endpoint) still fails until the migration is applied.
 */
async function selectDebugDice(
  transaction: LudoDrizzleTransaction,
  environment: LudoEnvironment,
  matchIds: readonly string[] | null,
): Promise<LudoDebugDiceRow[]> {
  try {
    return await transaction.transaction(async (savepoint) =>
      (
        await savepoint
          .select()
          .from(ludoDebugDice)
          .where(
            and(
              eq(ludoDebugDice.appId, LUDO_STORE_APP_ID),
              eq(ludoDebugDice.environment, environment),
              matchIds ? inArray(ludoDebugDice.matchId, [...matchIds]) : undefined,
            ),
          )
      ).map(rowToDebugDice),
    );
  } catch (cause) {
    if (!isUndefinedTableError(cause)) throw cause;
    console.warn(JSON.stringify({ event: "ludo_debug_dice_table_missing", environment }));
    return [];
  }
}

function iso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string") return value;
  throw new LudoStorageError("Ludo row has an invalid timestamp");
}

function isoOrNull(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return iso(value);
}

function toDate(value: string): Date {
  return new Date(value);
}

function toDateOrNull(value: string | null): Date | null {
  return value === null ? null : toDate(value);
}

function rowToMatch(row: Record<string, unknown>): LudoMatchRow {
  return {
    matchId: row.matchId as string,
    environment: row.environment as LudoEnvironment,
    mode: row.mode as LudoMatchRow["mode"],
    status: row.status as string,
    seatCount: row.seatCount as number,
    rulesVersion: row.rulesVersion as string,
    currentTurnSeat: row.currentTurnSeat as number,
    phase: row.phase as string,
    sixStreak: row.sixStreak as number,
    turnDeadlineAt: isoOrNull(row.turnDeadlineAt),
    revision: row.revision as number,
    matchOrigin: row.matchOrigin as LudoMatchRow["matchOrigin"],
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

function rowToPlayer(row: Record<string, unknown>): LudoPlayerRow {
  return {
    matchId: row.matchId as string,
    environment: row.environment as LudoEnvironment,
    seat: row.seat as number,
    subject: (row.subject as string | null) ?? null,
    isBot: row.isBot as boolean,
    botDifficulty: (row.botDifficulty as string | null) ?? null,
    displayNameCache: (row.displayNameCache as string | null) ?? null,
    connectedAt: isoOrNull(row.connectedAt),
    missCount: row.missCount as number,
  };
}

function rowToEvent(row: Record<string, unknown>): LudoEventRow {
  return {
    matchId: row.matchId as string,
    environment: row.environment as LudoEnvironment,
    sequence: row.sequence as number,
    eventType: row.eventType as string,
    payload: row.payload,
    createdAt: iso(row.createdAt),
  };
}

function rowToCommand(row: Record<string, unknown>): LudoCommandRow {
  return {
    matchId: row.matchId as string,
    environment: row.environment as LudoEnvironment,
    idempotencyKey: row.idempotencyKey as string,
    commandType: row.commandType as string,
    resultSummary: row.resultSummary,
    createdAt: iso(row.createdAt),
  };
}

function rowToTicket(row: Record<string, unknown>): LudoMatchmakingTicketRow {
  return {
    ticketId: row.ticketId as string,
    environment: row.environment as LudoEnvironment,
    subject: row.subject as string,
    mode: row.mode as LudoMatchmakingTicketRow["mode"],
    seatTarget: row.seatTarget as number,
    status: row.status as LudoMatchmakingTicketRow["status"],
    matchedMatchId: (row.matchedMatchId as string | null) ?? null,
    coinTier: (row.coinTier as LudoMatchmakingTicketRow["coinTier"]) ?? null,
    createdAt: iso(row.createdAt),
    expiresAt: iso(row.expiresAt),
  };
}

function rowToRoom(row: Record<string, unknown>): LudoRoomRow {
  return {
    roomCode: row.roomCode as string,
    environment: row.environment as LudoEnvironment,
    ownerSubject: row.ownerSubject as string,
    mode: row.mode as LudoRoomRow["mode"],
    seatTarget: row.seatTarget as number,
    matchId: (row.matchId as string | null) ?? null,
    coinTier: (row.coinTier as LudoRoomRow["coinTier"]) ?? null,
    createdAt: iso(row.createdAt),
    expiresAt: iso(row.expiresAt),
  };
}

function rowToDebugDice(row: Record<string, unknown>): LudoDebugDiceRow {
  const values = Array.isArray(row.values)
    ? (row.values as unknown[]).filter(
        (v): v is number => typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 6,
      )
    : [];
  return {
    matchId: row.matchId as string,
    environment: row.environment as LudoEnvironment,
    values,
    updatedAt: iso(row.updatedAt),
  };
}

function byKey<T>(rows: T[], key: (row: T) => string): Map<string, T> {
  return new Map(rows.map((row) => [key(row), row]));
}

const matchKey = (row: LudoMatchRow) => row.matchId;
const playerKey = (row: LudoPlayerRow) => `${row.matchId}\u0000${row.seat}`;
const eventKey = (row: LudoEventRow) => `${row.matchId}\u0000${row.sequence}`;
const commandKey = (row: LudoCommandRow) => `${row.matchId}\u0000${row.idempotencyKey}`;
const ticketKey = (row: LudoMatchmakingTicketRow) => row.ticketId;
const roomKey = (row: LudoRoomRow) => row.roomCode;
const debugDiceKey = (row: LudoDebugDiceRow) => row.matchId;

async function syncMatches(
  transaction: LudoDrizzleTransaction,
  environment: LudoEnvironment,
  before: LudoMatchRow[],
  after: LudoMatchRow[],
): Promise<void> {
  const beforeByKey = byKey(before, matchKey);
  const afterByKey = byKey(after, matchKey);
  for (const row of before) {
    if (!afterByKey.has(matchKey(row)))
      await transaction
        .delete(ludoMatches)
        .where(
          and(
            eq(ludoMatches.appId, LUDO_STORE_APP_ID),
            eq(ludoMatches.environment, environment),
            eq(ludoMatches.matchId, row.matchId),
          ),
        );
  }
  for (const row of after) {
    const existing = beforeByKey.get(matchKey(row));
    if (existing && JSON.stringify(existing) === JSON.stringify(row)) continue;
    const values = {
      appId: LUDO_STORE_APP_ID,
      environment,
      matchId: row.matchId,
      mode: row.mode,
      status: row.status,
      seatCount: row.seatCount,
      rulesVersion: row.rulesVersion,
      currentTurnSeat: row.currentTurnSeat,
      phase: row.phase,
      sixStreak: row.sixStreak,
      turnDeadlineAt: toDateOrNull(row.turnDeadlineAt),
      revision: row.revision,
      matchOrigin: row.matchOrigin,
      createdAt: toDate(row.createdAt),
      updatedAt: toDate(row.updatedAt),
    };
    if (!existing) {
      await transaction.insert(ludoMatches).values(values);
      continue;
    }
    // Optimistic-concurrency guard: only apply the update if the row's
    // revision still matches the value this transaction read. A row
    // updated concurrently between our read and this write means another
    // writer committed first — surface that as a conflict rather than
    // silently overwriting it.
    const updated = await transaction
      .update(ludoMatches)
      .set(values)
      .where(
        and(
          eq(ludoMatches.appId, LUDO_STORE_APP_ID),
          eq(ludoMatches.environment, environment),
          eq(ludoMatches.matchId, row.matchId),
          eq(ludoMatches.revision, existing.revision),
        ),
      )
      .returning({ matchId: ludoMatches.matchId });
    if (updated.length === 0)
      throw new LudoStorageError(
        `Ludo match ${row.matchId} was modified by another writer`,
        "ludo_match_conflict",
      );
  }
}

async function syncPlayers(
  transaction: LudoDrizzleTransaction,
  environment: LudoEnvironment,
  before: LudoPlayerRow[],
  after: LudoPlayerRow[],
): Promise<void> {
  const beforeByKey = byKey(before, playerKey);
  const afterByKey = byKey(after, playerKey);
  for (const row of before) {
    if (!afterByKey.has(playerKey(row)))
      await transaction
        .delete(ludoPlayers)
        .where(
          and(
            eq(ludoPlayers.appId, LUDO_STORE_APP_ID),
            eq(ludoPlayers.environment, environment),
            eq(ludoPlayers.matchId, row.matchId),
            eq(ludoPlayers.seat, row.seat),
          ),
        );
  }
  for (const row of after) {
    const existing = beforeByKey.get(playerKey(row));
    if (existing && JSON.stringify(existing) === JSON.stringify(row)) continue;
    const values = {
      appId: LUDO_STORE_APP_ID,
      environment,
      matchId: row.matchId,
      seat: row.seat,
      subject: row.subject,
      isBot: row.isBot,
      botDifficulty: row.botDifficulty,
      displayNameCache: row.displayNameCache,
      connectedAt: toDateOrNull(row.connectedAt),
      missCount: row.missCount,
    };
    const target = [
      ludoPlayers.appId,
      ludoPlayers.environment,
      ludoPlayers.matchId,
      ludoPlayers.seat,
    ];
    if (existing) {
      await transaction
        .insert(ludoPlayers)
        .values(values)
        .onConflictDoUpdate({ target, set: values });
      continue;
    }
    // A seat this transaction filled. Two concurrent joins of a non-final
    // seat both read the same roster and pick the same seat without touching
    // the match row, so the revision guard never fires for them: an upsert
    // would let the later commit silently overwrite the earlier player.
    // Insert-only instead, and surface a taken seat as a conflict so the
    // caller (`retryOnMatchConflict`) re-reads the roster and picks again.
    const inserted = await transaction
      .insert(ludoPlayers)
      .values(values)
      .onConflictDoNothing({ target })
      .returning({ seat: ludoPlayers.seat });
    if (inserted.length === 0)
      throw new LudoStorageError(
        `Ludo match ${row.matchId} seat ${row.seat} was taken by another writer`,
        "ludo_match_conflict",
      );
  }
}

async function syncEvents(
  transaction: LudoDrizzleTransaction,
  environment: LudoEnvironment,
  before: LudoEventRow[],
  after: LudoEventRow[],
): Promise<void> {
  // Append-only: events are never mutated or removed once written, so the
  // only targeted write is inserting rows that are new since `before`.
  const beforeKeys = new Set(before.map(eventKey));
  const additions = after.filter((row) => !beforeKeys.has(eventKey(row)));
  for (const row of additions) {
    await transaction
      .insert(ludoEvents)
      .values({
        appId: LUDO_STORE_APP_ID,
        environment,
        matchId: row.matchId,
        sequence: row.sequence,
        eventType: row.eventType,
        payload: row.payload,
        createdAt: toDate(row.createdAt),
      })
      .onConflictDoNothing({
        target: [ludoEvents.appId, ludoEvents.environment, ludoEvents.matchId, ludoEvents.sequence],
      });
  }
}

async function syncCommands(
  transaction: LudoDrizzleTransaction,
  environment: LudoEnvironment,
  before: LudoCommandRow[],
  after: LudoCommandRow[],
): Promise<void> {
  // Append-only idempotency ledger: a repeated idempotency key is a no-op
  // insert (the caller reads the existing row's result_summary instead of
  // re-running the command), so this never overwrites a prior result.
  const beforeKeys = new Set(before.map(commandKey));
  const additions = after.filter((row) => !beforeKeys.has(commandKey(row)));
  for (const row of additions) {
    await transaction
      .insert(ludoCommands)
      .values({
        appId: LUDO_STORE_APP_ID,
        environment,
        matchId: row.matchId,
        idempotencyKey: row.idempotencyKey,
        commandType: row.commandType,
        resultSummary: row.resultSummary,
        createdAt: toDate(row.createdAt),
      })
      .onConflictDoNothing({
        target: [
          ludoCommands.appId,
          ludoCommands.environment,
          ludoCommands.matchId,
          ludoCommands.idempotencyKey,
        ],
      });
  }
}

async function syncTickets(
  transaction: LudoDrizzleTransaction,
  environment: LudoEnvironment,
  before: LudoMatchmakingTicketRow[],
  after: LudoMatchmakingTicketRow[],
): Promise<void> {
  const beforeByKey = byKey(before, ticketKey);
  const afterByKey = byKey(after, ticketKey);
  for (const row of before) {
    if (!afterByKey.has(ticketKey(row)))
      await transaction
        .delete(ludoMatchmakingTickets)
        .where(
          and(
            eq(ludoMatchmakingTickets.appId, LUDO_STORE_APP_ID),
            eq(ludoMatchmakingTickets.environment, environment),
            eq(ludoMatchmakingTickets.ticketId, row.ticketId),
          ),
        );
  }
  for (const row of after) {
    const existing = beforeByKey.get(ticketKey(row));
    if (existing && JSON.stringify(existing) === JSON.stringify(row)) continue;
    const values = {
      appId: LUDO_STORE_APP_ID,
      environment,
      ticketId: row.ticketId,
      subject: row.subject,
      mode: row.mode,
      seatTarget: row.seatTarget,
      status: row.status,
      matchedMatchId: row.matchedMatchId,
      coinTier: row.coinTier,
      createdAt: toDate(row.createdAt),
      expiresAt: toDate(row.expiresAt),
    };
    const target = [
      ludoMatchmakingTickets.appId,
      ludoMatchmakingTickets.environment,
      ludoMatchmakingTickets.ticketId,
    ];
    if (!existing) {
      // A row this transaction created. Ticket ids are derived from
      // `(subject, idempotencyKey)`, so a concurrent retry of the same
      // create may have inserted it first and its inline pairing may
      // already have marked it `matched`: insert-only, never reset it.
      try {
        await transaction.insert(ludoMatchmakingTickets).values(values).onConflictDoNothing({
          target,
        });
      } catch (error) {
        // Two creates for one subject raced; the unique index lets one win (a conflict, not an outage).
        if (isSearchingSubjectViolation(error)) throw new LudoTicketConflictError();
        throw error;
      }
      continue;
    }
    await transaction
      .insert(ludoMatchmakingTickets)
      .values(values)
      .onConflictDoUpdate({
        target: [
          ludoMatchmakingTickets.appId,
          ludoMatchmakingTickets.environment,
          ludoMatchmakingTickets.ticketId,
        ],
        set: values,
      });
  }
}

async function syncRooms(
  transaction: LudoDrizzleTransaction,
  environment: LudoEnvironment,
  before: LudoRoomRow[],
  after: LudoRoomRow[],
): Promise<void> {
  const beforeByKey = byKey(before, roomKey);
  const afterByKey = byKey(after, roomKey);
  for (const row of before) {
    if (!afterByKey.has(roomKey(row)))
      await transaction
        .delete(ludoRooms)
        .where(
          and(
            eq(ludoRooms.appId, LUDO_STORE_APP_ID),
            eq(ludoRooms.environment, environment),
            eq(ludoRooms.roomCode, row.roomCode),
          ),
        );
  }
  for (const row of after) {
    const existing = beforeByKey.get(roomKey(row));
    if (existing && JSON.stringify(existing) === JSON.stringify(row)) continue;
    const values = {
      appId: LUDO_STORE_APP_ID,
      environment,
      roomCode: row.roomCode,
      ownerSubject: row.ownerSubject,
      mode: row.mode,
      seatTarget: row.seatTarget,
      matchId: row.matchId,
      coinTier: row.coinTier,
      createdAt: toDate(row.createdAt),
      expiresAt: toDate(row.expiresAt),
    };
    await transaction
      .insert(ludoRooms)
      .values(values)
      .onConflictDoUpdate({
        target: [ludoRooms.appId, ludoRooms.environment, ludoRooms.roomCode],
        set: values,
      });
  }
}

async function syncDebugDice(
  transaction: LudoDrizzleTransaction,
  environment: LudoEnvironment,
  before: LudoDebugDiceRow[],
  after: LudoDebugDiceRow[],
): Promise<void> {
  const beforeByKey = byKey(before, debugDiceKey);
  const afterByKey = byKey(after, debugDiceKey);
  for (const row of before) {
    if (!afterByKey.has(debugDiceKey(row)))
      await transaction
        .delete(ludoDebugDice)
        .where(
          and(
            eq(ludoDebugDice.appId, LUDO_STORE_APP_ID),
            eq(ludoDebugDice.environment, environment),
            eq(ludoDebugDice.matchId, row.matchId),
          ),
        );
  }
  for (const row of after) {
    const existing = beforeByKey.get(debugDiceKey(row));
    if (existing && JSON.stringify(existing) === JSON.stringify(row)) continue;
    const values = {
      appId: LUDO_STORE_APP_ID,
      environment,
      matchId: row.matchId,
      values: row.values,
      updatedAt: toDate(row.updatedAt),
    };
    await transaction
      .insert(ludoDebugDice)
      .values(values)
      .onConflictDoUpdate({
        target: [ludoDebugDice.appId, ludoDebugDice.environment, ludoDebugDice.matchId],
        set: values,
      });
  }
}
