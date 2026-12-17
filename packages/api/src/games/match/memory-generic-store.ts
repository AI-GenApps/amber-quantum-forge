import type { GameId } from "@repo/match-core";
import type {
  GenericEvent,
  GenericMatchStore,
  GenericSession,
  GenericTicket,
  GenericTicketStatus,
  NewGenericEvent,
} from "./generic-types";

/// In-memory `GenericMatchStore` for tests. The transaction argument is `null`. Stored records are
/// cloned on the way in and out, so callers cannot mutate rows by accident.

const clone = <T>(value: T): T => structuredClone(value);
const sessionKey = (gameId: GameId, matchId: string) => `${gameId}\u0000${matchId}`;

export class MemoryGenericMatchStore implements GenericMatchStore<null> {
  private readonly tickets = new Map<string, GenericTicket>();
  private readonly sessions = new Map<string, GenericSession>();
  private readonly events = new Map<string, GenericEvent[]>();
  private readonly commands = new Map<string, unknown>();

  async transact<T>(fn: (tx: null) => Promise<T>): Promise<T> {
    return fn(null);
  }

  async insertTicket(_tx: null, ticket: GenericTicket): Promise<boolean> {
    for (const existing of this.tickets.values()) {
      if (
        existing.status === "searching" &&
        existing.gameId === ticket.gameId &&
        existing.subject === ticket.subject
      ) {
        return false;
      }
    }
    this.tickets.set(ticket.id, clone(ticket));
    return true;
  }

  async findSearchingTicket(
    _tx: null,
    gameId: GameId,
    subject: string,
  ): Promise<GenericTicket | null> {
    for (const ticket of this.tickets.values()) {
      if (ticket.gameId === gameId && ticket.subject === subject && ticket.status === "searching") {
        return clone(ticket);
      }
    }
    return null;
  }

  async getTicket(_tx: null, id: string): Promise<GenericTicket | null> {
    const ticket = this.tickets.get(id);
    return ticket ? clone(ticket) : null;
  }

  async lockMatchmaking(): Promise<void> {}

  async lockSearchingTickets(_tx: null, gameId: GameId, limit: number): Promise<GenericTicket[]> {
    return [...this.tickets.values()]
      .filter((ticket) => ticket.gameId === gameId && ticket.status === "searching")
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id))
      .slice(0, limit)
      .map(clone);
  }

  async setTicketStatus(
    _tx: null,
    id: string,
    status: GenericTicketStatus,
    matchId?: string,
  ): Promise<void> {
    const ticket = this.tickets.get(id);
    if (!ticket) throw new Error(`MemoryGenericMatchStore: no ticket ${id}`);
    ticket.status = status;
    if (matchId !== undefined) ticket.matchId = matchId;
  }

  async insertSession(_tx: null, session: GenericSession): Promise<void> {
    const key = sessionKey(session.gameId, session.matchId);
    if (this.sessions.has(key)) throw new Error(`MemoryGenericMatchStore: duplicate ${key}`);
    this.sessions.set(key, clone(session));
    this.events.set(key, []);
  }

  async getSession(_tx: null, gameId: GameId, matchId: string): Promise<GenericSession | null> {
    const session = this.sessions.get(sessionKey(gameId, matchId));
    return session ? clone(session) : null;
  }

  async saveSession(_tx: null, session: GenericSession, expectedVersion: number): Promise<boolean> {
    const key = sessionKey(session.gameId, session.matchId);
    const stored = this.sessions.get(key);
    if (!stored || stored.version !== expectedVersion) return false;
    this.sessions.set(key, clone(session));
    return true;
  }

  async listActiveSessionIds(_tx: null, gameId: GameId, subject: string): Promise<string[]> {
    return [...this.sessions.values()]
      .filter(
        (session) =>
          session.gameId === gameId &&
          session.status === "active" &&
          session.seats.some((seat) => seat.subject === subject),
      )
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((session) => session.matchId);
  }

  async appendEvent(
    _tx: null,
    gameId: GameId,
    matchId: string,
    event: NewGenericEvent,
    now: Date,
  ): Promise<GenericEvent> {
    const list = this.events.get(sessionKey(gameId, matchId));
    if (!list) throw new Error(`MemoryGenericMatchStore: no session ${matchId}`);
    const record: GenericEvent = { ...clone(event), seq: list.length + 1, createdAt: now };
    list.push(record);
    return clone(record);
  }

  async listEvents(
    _tx: null,
    gameId: GameId,
    matchId: string,
    afterSeq: number,
  ): Promise<GenericEvent[]> {
    return (this.events.get(sessionKey(gameId, matchId)) ?? [])
      .filter((event) => event.seq > afterSeq)
      .map(clone);
  }

  async getCommandResponse(
    _tx: null,
    gameId: GameId,
    matchId: string,
    subject: string,
    commandId: string,
  ): Promise<{ response: unknown } | null> {
    const key = `${sessionKey(gameId, matchId)}\u0000${subject}\u0000${commandId}`;
    return this.commands.has(key) ? { response: clone(this.commands.get(key)) } : null;
  }

  async putCommandResponse(
    _tx: null,
    gameId: GameId,
    matchId: string,
    subject: string,
    commandId: string,
    response: unknown,
  ): Promise<void> {
    this.commands.set(
      `${sessionKey(gameId, matchId)}\u0000${subject}\u0000${commandId}`,
      clone(response),
    );
  }
}
