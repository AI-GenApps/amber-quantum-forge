import {
  and,
  asc,
  chessMatchEvents,
  chessMatches,
  chessMatchmakingTickets,
  chessPlayers,
  chessRooms,
  chessTrainingDaily,
  count,
  db,
  desc,
  eq,
  gt,
  lt,
  lte,
  ne,
  or,
  sql,
} from "@repo/db";
import type { DeadlineKey, DeadlineRef, MatchTelemetryEvent } from "@repo/match-core";
import { DrizzleMatchScheduler } from "../match/drizzle-scheduler";
import { DrizzleMatchTelemetry } from "../match/drizzle-telemetry";
import {
  type ChessEventType,
  type ChessMatchEvent,
  type ChessMatchRecord,
  type ChessPlayerRecord,
  type ChessRoomRecord,
  type ChessTicketRecord,
  type ChessTrainingDailyRecord,
  type ChessTrainingLeaderboardRow,
  DELETED_PLAYER_UID_PREFIX,
} from "./contracts";
import {
  type ChessMatchPatch,
  type ChessRoomPatch,
  type ChessStore,
  type ChessTicketPatch,
  type ChessTx,
  type NewChessEvent,
  NicknameTakenError,
} from "./store";

type Database = typeof db;
type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

type MatchRow = typeof chessMatches.$inferSelect;
type RoomRow = typeof chessRooms.$inferSelect;
type TicketRow = typeof chessMatchmakingTickets.$inferSelect;
type EventRow = typeof chessMatchEvents.$inferSelect;
type PlayerRow = typeof chessPlayers.$inferSelect;

const toMatch = (row: MatchRow): ChessMatchRecord => ({
  ...row,
  status: row.status as ChessMatchRecord["status"],
  result: row.result as ChessMatchRecord["result"],
  reason: row.reason as ChessMatchRecord["reason"],
  origin: row.origin as ChessMatchRecord["origin"],
  botColor: row.botColor as ChessMatchRecord["botColor"],
  botPersona: row.botPersona as ChessMatchRecord["botPersona"],
});

const toRoom = (row: RoomRow): ChessRoomRecord => ({
  ...row,
  hostColor: row.hostColor as ChessRoomRecord["hostColor"],
  status: row.status as ChessRoomRecord["status"],
});

const toTicket = (row: TicketRow): ChessTicketRecord => ({
  ...row,
  status: row.status as ChessTicketRecord["status"],
});

const toEvent = (row: EventRow): ChessMatchEvent => ({
  matchId: row.matchId,
  seq: row.seq,
  type: row.type as ChessEventType,
  actorUid: row.actorUid,
  clientId: row.clientId,
  payload: row.payload as Record<string, unknown>,
  createdAt: row.createdAt.toISOString(),
});

const toPlayer = (row: PlayerRow): ChessPlayerRecord => ({ ...row });

/**
 * The predicate of the partial unique idempotency indexes (migration 0020), unqualified so that
 * `ON CONFLICT (...) WHERE ...` infers them.
 */
const IDEMPOTENCY_PREDICATE = sql.raw('"idempotency_key" IS NOT NULL');

/** Name of the unique index on `lower(nickname)` of live players (migration 0014). */
const NICKNAME_INDEX = "chess_players_nickname_live_idx";

const isNicknameViolation = (error: unknown): boolean => {
  for (let e: unknown = error, depth = 0; e && depth < 4; depth++) {
    const { code, constraint_name, constraint } = e as Record<string, unknown>;
    if (code === "23505" && (constraint_name ?? constraint) === NICKNAME_INDEX) return true;
    e = (e as { cause?: unknown }).cause;
  }
  return false;
};

/**
 * Postgres implementation. `transact` is one database transaction; rows that
 * a request mutates (match, room, ticket) are read `FOR UPDATE`, so concurrent
 * requests on the same match serialise and `(match_id, seq)` stays gap-free.
 */
export class DrizzleChessStore implements ChessStore {
  constructor(private readonly database: Database = db) {}

  private readonly scheduler = new DrizzleMatchScheduler();
  private readonly telemetry = new DrizzleMatchTelemetry();

  transact<T>(fn: (tx: ChessTx) => Promise<T>): Promise<T> {
    return this.database.transaction((transaction) =>
      fn(new DrizzleTx(transaction, this.scheduler, this.telemetry)),
    );
  }
}

class DrizzleTx implements ChessTx {
  constructor(
    private readonly tx: Transaction,
    private readonly scheduler: DrizzleMatchScheduler,
    private readonly telemetry: DrizzleMatchTelemetry,
  ) {}

  scheduleDeadline(ref: DeadlineRef) {
    return this.scheduler.upsert(this.tx, ref);
  }

  clearDeadline(key: DeadlineKey) {
    return this.scheduler.clear(this.tx, key);
  }

  recordTelemetry(event: MatchTelemetryEvent) {
    return this.telemetry.record(this.tx, event);
  }

  async getPlayer(uid: string) {
    const [row] = await this.tx
      .select()
      .from(chessPlayers)
      .where(eq(chessPlayers.uid, uid))
      .limit(1);
    return row ? toPlayer(row) : null;
  }

  async getPlayerForUpdate(uid: string) {
    const [row] = await this.tx
      .select()
      .from(chessPlayers)
      .where(eq(chessPlayers.uid, uid))
      .limit(1)
      .for("update");
    return row ? toPlayer(row) : null;
  }

  async isNicknameTaken(nickname: string, exceptUid: string) {
    const [row] = await this.tx
      .select({ uid: chessPlayers.uid })
      .from(chessPlayers)
      .where(
        and(
          sql`lower(${chessPlayers.nickname}) = ${nickname.toLowerCase()}`,
          ne(chessPlayers.uid, exceptUid),
          sql`${chessPlayers.uid} NOT LIKE ${`${DELETED_PLAYER_UID_PREFIX}%`}`,
        ),
      )
      .limit(1);
    return row !== undefined;
  }

  /**
   * Runs `write` in a savepoint, so a rejected nickname does not poison the surrounding
   * transaction (the caller picks another one and goes on).
   */
  private async guarded(write: (tx: Transaction) => Promise<unknown>): Promise<void> {
    try {
      await this.tx.transaction(write);
    } catch (error) {
      if (isNicknameViolation(error)) throw new NicknameTakenError();
      throw error;
    }
  }

  async insertPlayerIfMissing(player: ChessPlayerRecord) {
    await this.guarded((sp) =>
      sp.insert(chessPlayers).values(player).onConflictDoNothing({ target: chessPlayers.uid }),
    );
    const stored = await this.getPlayer(player.uid);
    if (!stored) throw new Error("chess player vanished after insert");
    return stored;
  }

  async updatePlayer(
    uid: string,
    patch: Partial<Pick<ChessPlayerRecord, "nickname" | "rating" | "games">>,
    now: Date,
  ) {
    await this.guarded((sp) =>
      sp
        .update(chessPlayers)
        .set({ ...patch, updatedAt: now })
        .where(eq(chessPlayers.uid, uid)),
    );
  }

  async anonymisePlayer(uid: string, anonymousUid: string, nickname: string, now: Date) {
    const t = this.tx;
    await t
      .update(chessPlayers)
      .set({ uid: anonymousUid, nickname, updatedAt: now })
      .where(eq(chessPlayers.uid, uid));
    // Embedded names first: they key off the match columns that are re-keyed next.
    for (const [side, column, tag] of [
      ["white", chessMatches.whiteUid, "White"],
      ["black", chessMatches.blackUid, "Black"],
    ] as const) {
      await t.execute(sql`
        UPDATE chess_match_events SET payload = jsonb_set(
          jsonb_set(payload, ARRAY[${side}, 'uid'], to_jsonb(${anonymousUid}::text)),
          ARRAY[${side}, 'nickname'], to_jsonb(${nickname}::text))
        WHERE type = 'started' AND payload -> ${side} ->> 'uid' = ${uid}
          AND match_id IN (SELECT id FROM chess_matches WHERE ${column} = ${uid})`);
      await t.execute(sql`
        UPDATE chess_matches SET pgn = regexp_replace(
          pgn, ${`\\[${tag} "[^\n]*"\\]`}, ${`[${tag} "${nickname}"]`}, 'n')
        WHERE ${column} = ${uid}`);
    }
    await t
      .update(chessMatches)
      .set({ whiteUid: anonymousUid })
      .where(eq(chessMatches.whiteUid, uid));
    await t
      .update(chessMatches)
      .set({ blackUid: anonymousUid })
      .where(eq(chessMatches.blackUid, uid));
    await t
      .update(chessMatches)
      .set({ drawOfferBy: anonymousUid })
      .where(eq(chessMatches.drawOfferBy, uid));
    await t
      .update(chessMatches)
      .set({ rematchOfferBy: anonymousUid })
      .where(eq(chessMatches.rematchOfferBy, uid));
    await t
      .update(chessMatchEvents)
      .set({ actorUid: anonymousUid })
      .where(eq(chessMatchEvents.actorUid, uid));
    await t.update(chessRooms).set({ hostUid: anonymousUid }).where(eq(chessRooms.hostUid, uid));
    await t.update(chessRooms).set({ guestUid: anonymousUid }).where(eq(chessRooms.guestUid, uid));
    await t
      .update(chessMatchmakingTickets)
      .set({ uid: anonymousUid, updatedAt: now })
      .where(eq(chessMatchmakingTickets.uid, uid));
  }

  async getMatch(id: string) {
    const [row] = await this.tx
      .select()
      .from(chessMatches)
      .where(eq(chessMatches.id, id))
      .limit(1)
      .for("update");
    return row ? toMatch(row) : null;
  }

  async insertMatch(match: ChessMatchRecord) {
    await this.tx.insert(chessMatches).values(match);
  }

  async updateMatch(id: string, patch: ChessMatchPatch, now: Date) {
    await this.tx
      .update(chessMatches)
      .set({ ...patch, updatedAt: now })
      .where(eq(chessMatches.id, id));
  }

  async listActiveMatchesFor(uid: string, limit: number) {
    const rows = await this.tx
      .select()
      .from(chessMatches)
      .where(
        and(
          eq(chessMatches.status, "active"),
          or(eq(chessMatches.whiteUid, uid), eq(chessMatches.blackUid, uid)),
        ),
      )
      .orderBy(desc(chessMatches.createdAt))
      .limit(limit);
    return rows.map(toMatch);
  }

  async listDueMatches(now: Date, limit: number) {
    const rows = await this.tx
      .select()
      .from(chessMatches)
      .where(and(eq(chessMatches.status, "active"), lte(chessMatches.deadlineAt, now)))
      .orderBy(asc(chessMatches.deadlineAt))
      .limit(limit);
    return rows.map(toMatch);
  }

  async listInactiveUntimedMatches(turnStartedBefore: Date, limit: number) {
    const rows = await this.tx
      .select()
      .from(chessMatches)
      .where(
        and(
          eq(chessMatches.status, "active"),
          eq(chessMatches.baseSeconds, 0),
          lte(chessMatches.turnStartedAt, turnStartedBefore),
          // At least two plies (one space-separated move pair): the first-move window covers fewer.
          sql`${chessMatches.movesUci} LIKE '% %'`,
        ),
      )
      .orderBy(asc(chessMatches.turnStartedAt))
      .limit(limit);
    return rows.map(toMatch);
  }

  async appendEvent(matchId: string, seq: number, event: NewChessEvent, now: Date) {
    const [row] = await this.tx
      .insert(chessMatchEvents)
      .values({
        matchId,
        seq,
        type: event.type,
        actorUid: event.actorUid,
        clientId: event.clientId ?? null,
        payload: event.payload,
        createdAt: now,
      })
      .returning();
    if (!row) throw new Error("chess event insert returned no row");
    return toEvent(row);
  }

  async listEvents(matchId: string, afterSeq: number, limit: number) {
    const rows = await this.tx
      .select()
      .from(chessMatchEvents)
      .where(and(eq(chessMatchEvents.matchId, matchId), gt(chessMatchEvents.seq, afterSeq)))
      .orderBy(asc(chessMatchEvents.seq))
      .limit(limit);
    return rows.map(toEvent);
  }

  async findEventByClientId(matchId: string, clientId: string) {
    const [row] = await this.tx
      .select()
      .from(chessMatchEvents)
      .where(and(eq(chessMatchEvents.matchId, matchId), eq(chessMatchEvents.clientId, clientId)))
      .limit(1);
    return row ? toEvent(row) : null;
  }

  async countEvents(matchId: string, type: ChessEventType, actorUid: string) {
    const [row] = await this.tx
      .select({ value: count() })
      .from(chessMatchEvents)
      .where(
        and(
          eq(chessMatchEvents.matchId, matchId),
          eq(chessMatchEvents.type, type),
          eq(chessMatchEvents.actorUid, actorUid),
        ),
      );
    return Number(row?.value ?? 0);
  }

  async getRoom(code: string) {
    const [row] = await this.tx
      .select()
      .from(chessRooms)
      .where(eq(chessRooms.code, code))
      .limit(1)
      .for("update");
    return row ? toRoom(row) : null;
  }

  async insertRoom(room: ChessRoomRecord) {
    // A repeated idempotency key does nothing; a repeated code (primary key) still throws.
    const inserted = await this.tx
      .insert(chessRooms)
      .values(room)
      .onConflictDoNothing({
        target: [chessRooms.hostUid, chessRooms.idempotencyKey],
        where: IDEMPOTENCY_PREDICATE,
      })
      .returning({ code: chessRooms.code });
    return inserted.length > 0;
  }

  async findRoomByIdempotencyKey(hostUid: string, key: string) {
    const [row] = await this.tx
      .select()
      .from(chessRooms)
      .where(and(eq(chessRooms.hostUid, hostUid), eq(chessRooms.idempotencyKey, key)))
      .limit(1);
    return row ? toRoom(row) : null;
  }

  async updateRoom(code: string, patch: ChessRoomPatch) {
    await this.tx.update(chessRooms).set(patch).where(eq(chessRooms.code, code));
  }

  async listOpenRoomsFor(hostUid: string) {
    const rows = await this.tx
      .select()
      .from(chessRooms)
      .where(and(eq(chessRooms.hostUid, hostUid), eq(chessRooms.status, "open")))
      .for("update");
    return rows.map(toRoom);
  }

  async listExpiredRooms(now: Date, limit: number) {
    const rows = await this.tx
      .select()
      .from(chessRooms)
      .where(and(eq(chessRooms.status, "open"), lte(chessRooms.expiresAt, now)))
      .limit(limit);
    return rows.map(toRoom);
  }

  async getTicket(id: string) {
    const [row] = await this.tx
      .select()
      .from(chessMatchmakingTickets)
      .where(eq(chessMatchmakingTickets.id, id))
      .limit(1)
      .for("update");
    return row ? toTicket(row) : null;
  }

  async insertTicket(ticket: ChessTicketRecord) {
    const inserted = await this.tx
      .insert(chessMatchmakingTickets)
      .values(ticket)
      .onConflictDoNothing({
        target: [chessMatchmakingTickets.uid, chessMatchmakingTickets.idempotencyKey],
        where: IDEMPOTENCY_PREDICATE,
      })
      .returning({ id: chessMatchmakingTickets.id });
    return inserted.length > 0;
  }

  async findTicketByIdempotencyKey(uid: string, key: string) {
    const [row] = await this.tx
      .select()
      .from(chessMatchmakingTickets)
      .where(
        and(eq(chessMatchmakingTickets.uid, uid), eq(chessMatchmakingTickets.idempotencyKey, key)),
      )
      .limit(1);
    return row ? toTicket(row) : null;
  }

  async updateTicket(id: string, patch: ChessTicketPatch, now: Date) {
    await this.tx
      .update(chessMatchmakingTickets)
      .set({ ...patch, updatedAt: now })
      .where(eq(chessMatchmakingTickets.id, id));
  }

  async listWaitingTicketsFor(uid: string) {
    const rows = await this.tx
      .select()
      .from(chessMatchmakingTickets)
      .where(
        and(eq(chessMatchmakingTickets.uid, uid), eq(chessMatchmakingTickets.status, "waiting")),
      )
      .for("update");
    return rows.map(toTicket);
  }

  async listWaitingTickets(
    control: { baseSeconds: number; incrementSeconds: number; rated: boolean },
    excludeUid: string | null,
    limit: number,
  ) {
    const conditions = [
      eq(chessMatchmakingTickets.status, "waiting"),
      eq(chessMatchmakingTickets.baseSeconds, control.baseSeconds),
      eq(chessMatchmakingTickets.incrementSeconds, control.incrementSeconds),
      eq(chessMatchmakingTickets.rated, control.rated),
    ];
    if (excludeUid) conditions.push(ne(chessMatchmakingTickets.uid, excludeUid));
    const rows = await this.tx
      .select()
      .from(chessMatchmakingTickets)
      .where(and(...conditions))
      .orderBy(asc(chessMatchmakingTickets.createdAt))
      .limit(limit)
      .for("update", { skipLocked: true });
    return rows.map(toTicket);
  }

  async listAllWaitingTickets(limit: number) {
    const rows = await this.tx
      .select()
      .from(chessMatchmakingTickets)
      .where(eq(chessMatchmakingTickets.status, "waiting"))
      .orderBy(asc(chessMatchmakingTickets.createdAt))
      .limit(limit);
    return rows.map(toTicket);
  }

  async getTrainingDaily(uid: string, date: string) {
    const [row] = await this.tx
      .select()
      .from(chessTrainingDaily)
      .where(and(eq(chessTrainingDaily.uid, uid), eq(chessTrainingDaily.date, date)))
      .limit(1);
    return row ?? null;
  }

  async insertTrainingDaily(entry: ChessTrainingDailyRecord) {
    const inserted = await this.tx
      .insert(chessTrainingDaily)
      .values(entry)
      .onConflictDoNothing({ target: [chessTrainingDaily.uid, chessTrainingDaily.date] })
      .returning({ uid: chessTrainingDaily.uid });
    return inserted.length > 0;
  }

  async listTrainingLeaderboard(
    date: string,
    limit: number,
  ): Promise<ChessTrainingLeaderboardRow[]> {
    return this.tx
      .select({
        uid: chessTrainingDaily.uid,
        nickname: chessPlayers.nickname,
        accuracy: chessTrainingDaily.accuracy,
        durationMs: chessTrainingDaily.durationMs,
        createdAt: chessTrainingDaily.createdAt,
      })
      .from(chessTrainingDaily)
      .innerJoin(chessPlayers, eq(chessPlayers.uid, chessTrainingDaily.uid))
      .where(
        and(
          eq(chessTrainingDaily.date, date),
          sql`${chessTrainingDaily.uid} NOT LIKE ${`${DELETED_PLAYER_UID_PREFIX}%`}`,
        ),
      )
      .orderBy(
        desc(chessTrainingDaily.accuracy),
        asc(chessTrainingDaily.durationMs),
        asc(chessTrainingDaily.createdAt),
        asc(chessTrainingDaily.uid),
      )
      .limit(limit);
  }

  async trainingRankOf(entry: ChessTrainingDailyRecord) {
    const t = chessTrainingDaily;
    const [row] = await this.tx
      .select({ better: count() })
      .from(t)
      .innerJoin(chessPlayers, eq(chessPlayers.uid, t.uid))
      .where(
        and(
          eq(t.date, entry.date),
          sql`${t.uid} NOT LIKE ${`${DELETED_PLAYER_UID_PREFIX}%`}`,
          or(
            gt(t.accuracy, entry.accuracy),
            and(eq(t.accuracy, entry.accuracy), lt(t.durationMs, entry.durationMs)),
            and(
              eq(t.accuracy, entry.accuracy),
              eq(t.durationMs, entry.durationMs),
              lt(t.createdAt, entry.createdAt),
            ),
            and(
              eq(t.accuracy, entry.accuracy),
              eq(t.durationMs, entry.durationMs),
              eq(t.createdAt, entry.createdAt),
              lt(t.uid, entry.uid),
            ),
          ),
        ),
      );
    return (row?.better ?? 0) + 1;
  }

  async deleteTrainingFor(uid: string) {
    await this.tx.delete(chessTrainingDaily).where(eq(chessTrainingDaily.uid, uid));
  }
}
