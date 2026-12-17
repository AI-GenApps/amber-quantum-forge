import {
  and,
  asc,
  db,
  desc,
  eq,
  gt,
  matchCommands,
  matchEvents,
  matchSeats,
  matchSessions,
  matchTickets,
  sql,
} from "@repo/db";
import type { BotPersona, GameId, MatchEndReason } from "@repo/match-core";
import type {
  GenericEvent,
  GenericMatchStore,
  GenericSeat,
  GenericSession,
  GenericTicket,
  GenericTicketStatus,
  NewGenericEvent,
} from "./generic-types";
import type { MatchExecutor } from "./types";

type TicketRow = typeof matchTickets.$inferSelect;
type SessionRow = typeof matchSessions.$inferSelect;
type SeatRow = typeof matchSeats.$inferSelect;
type EventRow = typeof matchEvents.$inferSelect;

const toTicket = (row: TicketRow): GenericTicket => ({
  ...row,
  status: row.status as GenericTicketStatus,
});

const toSeat = (row: SeatRow): GenericSeat => ({
  seat: row.seat,
  subject: row.subject,
  isBot: row.isBot,
  persona: (row.persona as BotPersona | null) ?? null,
  publicId: row.publicId,
  missedTurns: row.missedTurns,
  botTakeover: row.botTakeover,
});

const toSession = (row: SessionRow, seats: SeatRow[]): GenericSession => ({
  gameId: row.gameId,
  matchId: row.matchId,
  queueKey: row.queueKey,
  status: row.status as GenericSession["status"],
  rated: row.rated,
  staked: row.staked,
  allowBots: row.allowBots,
  turnSeat: row.turnSeat,
  version: row.version,
  state: row.state,
  winnerSeat: row.winnerSeat,
  endReason: row.endReason as MatchEndReason | null,
  seats: seats.map(toSeat).sort((a, b) => a.seat - b.seat),
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
  endedAt: row.endedAt,
});

const toEvent = (row: EventRow): GenericEvent => ({
  seq: row.seq,
  type: row.type,
  seat: row.seat,
  payload: row.payload,
  createdAt: row.createdAt,
});

const sessionWhere = (gameId: GameId, matchId: string) =>
  and(eq(matchSessions.gameId, gameId), eq(matchSessions.matchId, matchId));

/** `GenericMatchStore` over the generic match tables. */
export class DrizzleGenericMatchStore implements GenericMatchStore<MatchExecutor> {
  constructor(private readonly database: typeof db = db) {}

  transact<T>(fn: (tx: MatchExecutor) => Promise<T>): Promise<T> {
    return this.database.transaction((tx) => fn(tx));
  }

  async insertTicket(tx: MatchExecutor, ticket: GenericTicket): Promise<boolean> {
    const inserted = await tx
      .insert(matchTickets)
      .values(ticket)
      .onConflictDoNothing()
      .returning({ id: matchTickets.id });
    return inserted.length > 0;
  }

  async findSearchingTicket(
    tx: MatchExecutor,
    gameId: GameId,
    subject: string,
  ): Promise<GenericTicket | null> {
    const [row] = await tx
      .select()
      .from(matchTickets)
      .where(
        and(
          eq(matchTickets.gameId, gameId),
          eq(matchTickets.subject, subject),
          eq(matchTickets.status, "searching"),
        ),
      )
      .limit(1);
    return row ? toTicket(row) : null;
  }

  async getTicket(tx: MatchExecutor, id: string, lock: boolean): Promise<GenericTicket | null> {
    const query = tx.select().from(matchTickets).where(eq(matchTickets.id, id)).limit(1);
    const [row] = lock ? await query.for("update") : await query;
    return row ? toTicket(row) : null;
  }

  async lockMatchmaking(tx: MatchExecutor, gameId: GameId): Promise<void> {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${`match-tickets:${gameId}`})::bigint)`,
    );
  }

  async lockSearchingTickets(
    tx: MatchExecutor,
    gameId: GameId,
    limit: number,
  ): Promise<GenericTicket[]> {
    const rows = await tx
      .select()
      .from(matchTickets)
      .where(and(eq(matchTickets.gameId, gameId), eq(matchTickets.status, "searching")))
      .orderBy(asc(matchTickets.createdAt), asc(matchTickets.id))
      .limit(limit)
      .for("update", { skipLocked: true });
    return rows.map(toTicket);
  }

  async setTicketStatus(
    tx: MatchExecutor,
    id: string,
    status: GenericTicketStatus,
    matchId?: string,
  ): Promise<void> {
    await tx
      .update(matchTickets)
      .set(matchId === undefined ? { status } : { status, matchId })
      .where(eq(matchTickets.id, id));
  }

  async insertSession(tx: MatchExecutor, session: GenericSession): Promise<void> {
    await tx.insert(matchSessions).values({
      gameId: session.gameId,
      matchId: session.matchId,
      queueKey: session.queueKey,
      status: session.status,
      rated: session.rated,
      staked: session.staked,
      allowBots: session.allowBots,
      turnSeat: session.turnSeat,
      version: session.version,
      state: session.state,
      winnerSeat: session.winnerSeat,
      endReason: session.endReason,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
      endedAt: session.endedAt,
    });
    if (session.seats.length > 0) {
      await tx.insert(matchSeats).values(
        session.seats.map((seat) => ({
          gameId: session.gameId,
          matchId: session.matchId,
          seat: seat.seat,
          subject: seat.subject,
          isBot: seat.isBot,
          persona: seat.persona,
          publicId: seat.publicId,
          missedTurns: seat.missedTurns,
          botTakeover: seat.botTakeover,
        })),
      );
    }
  }

  async getSession(
    tx: MatchExecutor,
    gameId: GameId,
    matchId: string,
    lock: boolean,
  ): Promise<GenericSession | null> {
    const query = tx.select().from(matchSessions).where(sessionWhere(gameId, matchId)).limit(1);
    const [row] = lock ? await query.for("update") : await query;
    if (!row) return null;
    const seats = await tx
      .select()
      .from(matchSeats)
      .where(and(eq(matchSeats.gameId, gameId), eq(matchSeats.matchId, matchId)));
    return toSession(row, seats);
  }

  async saveSession(
    tx: MatchExecutor,
    session: GenericSession,
    expectedVersion: number,
  ): Promise<boolean> {
    const updated = await tx
      .update(matchSessions)
      .set({
        status: session.status,
        turnSeat: session.turnSeat,
        version: session.version,
        state: session.state,
        winnerSeat: session.winnerSeat,
        endReason: session.endReason,
        updatedAt: session.updatedAt,
        endedAt: session.endedAt,
      })
      .where(
        and(
          sessionWhere(session.gameId, session.matchId),
          eq(matchSessions.version, expectedVersion),
        ),
      )
      .returning({ matchId: matchSessions.matchId });
    if (updated.length === 0) return false;
    for (const seat of session.seats) {
      await tx
        .update(matchSeats)
        .set({ missedTurns: seat.missedTurns, botTakeover: seat.botTakeover })
        .where(
          and(
            eq(matchSeats.gameId, session.gameId),
            eq(matchSeats.matchId, session.matchId),
            eq(matchSeats.seat, seat.seat),
          ),
        );
    }
    return true;
  }

  async listActiveSessionIds(
    tx: MatchExecutor,
    gameId: GameId,
    subject: string,
  ): Promise<string[]> {
    const rows = await tx
      .select({ matchId: matchSessions.matchId })
      .from(matchSessions)
      .innerJoin(
        matchSeats,
        and(
          eq(matchSeats.gameId, matchSessions.gameId),
          eq(matchSeats.matchId, matchSessions.matchId),
        ),
      )
      .where(
        and(
          eq(matchSessions.gameId, gameId),
          eq(matchSessions.status, "active"),
          eq(matchSeats.subject, subject),
        ),
      )
      .orderBy(desc(matchSessions.createdAt));
    return rows.map((row) => row.matchId);
  }

  async appendEvent(
    tx: MatchExecutor,
    gameId: GameId,
    matchId: string,
    event: NewGenericEvent,
    now: Date,
  ): Promise<GenericEvent> {
    // Callers hold the session row lock, so reading the last seq and inserting the next is safe.
    const [last] = await tx
      .select({ seq: sql<number>`coalesce(max(${matchEvents.seq}), 0)` })
      .from(matchEvents)
      .where(and(eq(matchEvents.gameId, gameId), eq(matchEvents.matchId, matchId)));
    const seq = (last?.seq ?? 0) + 1;
    const [row] = await tx
      .insert(matchEvents)
      .values({
        gameId,
        matchId,
        seq,
        type: event.type,
        seat: event.seat,
        payload: event.payload ?? {},
        createdAt: now,
      })
      .returning();
    if (!row) throw new Error("match_events insert returned no row");
    return toEvent(row);
  }

  async listEvents(
    tx: MatchExecutor,
    gameId: GameId,
    matchId: string,
    afterSeq: number,
  ): Promise<GenericEvent[]> {
    const rows = await tx
      .select()
      .from(matchEvents)
      .where(
        and(
          eq(matchEvents.gameId, gameId),
          eq(matchEvents.matchId, matchId),
          gt(matchEvents.seq, afterSeq),
        ),
      )
      .orderBy(asc(matchEvents.seq));
    return rows.map(toEvent);
  }

  async getCommandResponse(
    tx: MatchExecutor,
    gameId: GameId,
    matchId: string,
    subject: string,
    commandId: string,
  ): Promise<{ response: unknown } | null> {
    const [row] = await tx
      .select()
      .from(matchCommands)
      .where(
        and(
          eq(matchCommands.gameId, gameId),
          eq(matchCommands.matchId, matchId),
          eq(matchCommands.subject, subject),
          eq(matchCommands.commandId, commandId),
        ),
      )
      .limit(1);
    return row ? { response: row.response } : null;
  }

  async putCommandResponse(
    tx: MatchExecutor,
    gameId: GameId,
    matchId: string,
    subject: string,
    commandId: string,
    response: unknown,
  ): Promise<void> {
    await tx
      .insert(matchCommands)
      .values({ gameId, matchId, subject, commandId, response })
      .onConflictDoNothing();
  }
}
