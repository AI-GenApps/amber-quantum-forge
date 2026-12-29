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
import {
  defaultSideEffectPorts,
  flushSideEffects,
  type LudoSideEffectPorts,
} from "./drizzle-store-effects";
import {
  rowToCommand,
  rowToDebugDice,
  rowToEvent,
  rowToMatch,
  rowToPlayer,
  rowToRoom,
  rowToTicket,
} from "./drizzle-store-rows";
import {
  syncCommands,
  syncDebugDice,
  syncEvents,
  syncMatches,
  syncPlayers,
  syncRooms,
  syncTickets,
} from "./drizzle-store-sync";
import { takeTableAttempt } from "./friends-table-limits";
import { loadTables, syncTables } from "./friends-table-store";
import { deriveSideEffects } from "./side-effects";
import {
  LUDO_STATE_SCHEMA_VERSION,
  LUDO_STORE_APP_ID,
  type LudoDebugDiceRow,
  type LudoLockResult,
  type LudoState,
  type LudoStateScope,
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
  constructor(
    private readonly database: typeof db = db,
    private readonly sideEffects: LudoSideEffectPorts = defaultSideEffectPorts(),
  ) {}

  takeTableAttempt(environment: LudoEnvironment, subject: string) {
    return takeTableAttempt(this.database, environment, subject);
  }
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
      const before = await selectState(transaction, environment, scope, true);
      const working = cloneState(before);
      const result = await operation(working);
      await syncTables(transaction, environment, before, working);
      await syncMatches(transaction, environment, before.matches, working.matches);
      await syncPlayers(transaction, environment, before.players, working.players);
      await syncEvents(transaction, environment, before.events, working.events);
      await syncCommands(transaction, environment, before.commands, working.commands);
      const stored = await syncTickets(
        transaction,
        environment,
        before.matchmakingTickets,
        working.matchmakingTickets,
      );
      // A ticket write that lost to a concurrent transition: adopt the stored truth in place, so
      // the operation's own row reference, its result and the derived telemetry all reflect it.
      for (const truth of stored) {
        const row = working.matchmakingTickets.find((t) => t.ticketId === truth.ticketId);
        if (row) Object.assign(row, truth);
      }
      await syncRooms(transaction, environment, before.rooms, working.rooms);
      if (environment !== "production") {
        await syncDebugDice(
          transaction,
          environment,
          before.debugDice ?? [],
          working.debugDice ?? [],
        );
      }
      // Deadlines and lifecycle telemetry commit or roll back with the rows that caused them.
      await flushSideEffects(
        transaction,
        deriveSideEffects(environment, before, working),
        this.sideEffects,
      );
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
  lock = false,
): Promise<LudoState> {
  const friendTables = scope?.friends
    ? await loadTables(transaction, environment, scope.friends, lock)
    : undefined;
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
  const ticketsWhere = scopedTicketsWhere(scope, rowScope, noRosterRows);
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
    ticketsWhere === null
      ? Promise.resolve([])
      : transaction
          .select()
          .from(ludoMatchmakingTickets)
          .where(
            and(
              eq(ludoMatchmakingTickets.appId, LUDO_STORE_APP_ID),
              eq(ludoMatchmakingTickets.environment, environment),
              ticketsWhere,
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
    ...(friendTables ? { friendTables } : {}),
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
 * The extra `ludo_matchmaking_tickets` filter for `scope` (`undefined`: every ticket of the
 * environment), or `null` when the scope loads no ticket at all. Mirrors `isTicketInScope`:
 * tickets named by id, the searching tickets of the named subjects, every searching ticket when asked, plus (unless
 * `matchTablesOnly`) the tickets matched into the scoped matches.
 */
function scopedTicketsWhere(
  scope: LudoStateScope | undefined,
  rowScope: readonly string[] | null,
  noRosterRows: boolean,
): SQL | undefined | null {
  if (!scope) return undefined;
  const ids = Array.from(new Set(scope.ticketIds ?? []));
  const subjects = Array.from(new Set(scope.searchingTicketSubjects ?? []));
  const conditions = [
    ids.length > 0 ? inArray(ludoMatchmakingTickets.ticketId, ids) : undefined,
    subjects.length > 0
      ? and(
          inArray(ludoMatchmakingTickets.subject, subjects),
          eq(ludoMatchmakingTickets.status, "searching"),
        )
      : undefined,
    scope.searchingTickets === true ? eq(ludoMatchmakingTickets.status, "searching") : undefined,
  ];
  if (!scope.matchTablesOnly) {
    if (rowScope === null) return undefined;
    if (!noRosterRows && rowScope.length > 0) {
      conditions.push(inArray(ludoMatchmakingTickets.matchedMatchId, [...rowScope]));
    }
  }
  const present = conditions.filter((condition) => condition !== undefined);
  return present.length === 0 ? null : (or(...present) ?? null);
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
