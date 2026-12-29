/// Row-diff writers of `DrizzleLudoStore` (split out of `drizzle-store.ts` to keep it under the
/// repo's max-lines limit): each writes only the rows that changed between the state a
/// transaction loaded and the state its operation left behind.
import {
  and,
  type db,
  eq,
  ludoCommands,
  ludoDebugDice,
  ludoEvents,
  ludoMatches,
  ludoMatchmakingTickets,
  ludoPlayers,
  ludoRooms,
  sql,
} from "@repo/db";
import type { LudoEnvironment } from "./contracts";
import { rowToTicket, toDate, toDateOrNull } from "./drizzle-store-rows";
import { isSearchingSubjectViolation, LudoTicketConflictError } from "./errors";
import {
  LUDO_STORE_APP_ID,
  type LudoCommandRow,
  type LudoDebugDiceRow,
  type LudoEventRow,
  type LudoMatchmakingTicketRow,
  type LudoMatchRow,
  type LudoPlayerRow,
  type LudoRoomRow,
  LudoStorageError,
} from "./store";

type LudoDrizzleTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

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

export async function syncMatches(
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
      friendTableId: existing?.friendTableId ?? row.friendTableId,
      friendPause: row.friendPause,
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
          existing.friendTableId
            ? sql`${ludoMatches.friendPause} is not distinct from ${existing.friendPause ? JSON.stringify(existing.friendPause) : null}::jsonb`
            : undefined,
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

export async function syncPlayers(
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
      persona: row.persona ?? null,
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

export async function syncEvents(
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

export async function syncCommands(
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

/**
 * Writes the changed ticket rows. Returns the stored truth of every ticket whose conditional
 * `searching` update matched no row (a concurrent transition won), so the caller can reconcile.
 */
export async function syncTickets(
  transaction: LudoDrizzleTransaction,
  environment: LudoEnvironment,
  before: LudoMatchmakingTicketRow[],
  after: LudoMatchmakingTicketRow[],
): Promise<LudoMatchmakingTicketRow[]> {
  const stored: LudoMatchmakingTicketRow[] = [];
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
    if (existing.status === "searching") {
      // Ending a searching ticket (cancel, expire, supersede, pair) only applies while it is still
      // searching in the database: a concurrent sweep may have just seated the player and marked it
      // `matched`, and overwriting that would leave the player in a match their client never opens.
      const updated = await transaction
        .update(ludoMatchmakingTickets)
        .set(values)
        .where(
          and(
            eq(ludoMatchmakingTickets.appId, LUDO_STORE_APP_ID),
            eq(ludoMatchmakingTickets.environment, environment),
            eq(ludoMatchmakingTickets.ticketId, row.ticketId),
            eq(ludoMatchmakingTickets.status, "searching"),
          ),
        )
        .returning({ ticketId: ludoMatchmakingTickets.ticketId });
      if (updated.length === 0) {
        // The write lost to a concurrent transition. Re-read the ticket in this transaction so the
        // caller reports what is stored (for example a cancel of a ticket a sweep just matched
        // answers `matched` with its match id, and the client opens the match).
        const [current] = await transaction
          .select()
          .from(ludoMatchmakingTickets)
          .where(
            and(
              eq(ludoMatchmakingTickets.appId, LUDO_STORE_APP_ID),
              eq(ludoMatchmakingTickets.environment, environment),
              eq(ludoMatchmakingTickets.ticketId, row.ticketId),
            ),
          );
        if (current) stored.push(rowToTicket(current));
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
  return stored;
}

export async function syncRooms(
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
      ownerProfileName: row.ownerProfileName ?? null,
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

export async function syncDebugDice(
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
