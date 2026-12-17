import type {
  DeadlineKey,
  DeadlineRef,
  MatchScheduler,
  MatchTelemetry,
  MatchTelemetryEvent,
} from "@repo/match-core";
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
import { type ChessStore, type ChessTx, type NewChessEvent, NicknameTakenError } from "./store";

export interface ChessMemoryState {
  players: Map<string, ChessPlayerRecord>;
  matches: Map<string, ChessMatchRecord>;
  events: Map<string, ChessMatchEvent[]>;
  rooms: Map<string, ChessRoomRecord>;
  tickets: Map<string, ChessTicketRecord>;
  /** Keyed `${uid}|${date}`. */
  training: Map<string, ChessTrainingDailyRecord>;
}

const emptyState = (): ChessMemoryState => ({
  players: new Map(),
  matches: new Map(),
  events: new Map(),
  rooms: new Map(),
  tickets: new Map(),
  training: new Map(),
});

export interface InMemoryChessStoreOptions {
  /** Receives the deadline rows of committed transactions (tests inspect it). */
  scheduler?: MatchScheduler<unknown>;
  /** Receives the lifecycle telemetry of committed transactions. */
  telemetry?: MatchTelemetry<unknown>;
}

/** In-memory store: one transaction at a time, rolled back (via snapshot) when `fn` throws. */
export class InMemoryChessStore implements ChessStore {
  private state = emptyState();
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly options: InMemoryChessStoreOptions = {}) {}

  transact<T>(fn: (tx: ChessTx) => Promise<T>): Promise<T> {
    const run = async (): Promise<T> => {
      const snapshot = structuredClone(this.state);
      try {
        return await fn(new MemoryTx(this.state, this.options));
      } catch (error) {
        this.state = snapshot;
        throw error;
      }
    };
    const result = this.queue.then(run, run);
    this.queue = result.catch(() => undefined);
    return result;
  }

  /** Test helper: direct read access without a transaction. */
  snapshot(): ChessMemoryState {
    return structuredClone(this.state);
  }
}

class MemoryTx implements ChessTx {
  constructor(
    private readonly state: ChessMemoryState,
    private readonly effects: InMemoryChessStoreOptions,
  ) {}

  async scheduleDeadline(ref: DeadlineRef) {
    await this.effects.scheduler?.upsert(null, ref);
  }

  async clearDeadline(key: DeadlineKey) {
    await this.effects.scheduler?.clear(null, key);
  }

  async recordTelemetry(event: MatchTelemetryEvent) {
    await this.effects.telemetry?.record(null, event);
  }

  async getPlayer(uid: string) {
    const row = this.state.players.get(uid);
    return row ? { ...row } : null;
  }

  /** The memory store serialises whole transactions, so no row lock is needed. */
  getPlayerForUpdate(uid: string) {
    return this.getPlayer(uid);
  }

  async isNicknameTaken(nickname: string, exceptUid: string) {
    const wanted = nickname.toLowerCase();
    for (const player of Array.from(this.state.players.values())) {
      if (player.uid === exceptUid || player.uid.startsWith(DELETED_PLAYER_UID_PREFIX)) continue;
      if (player.nickname.toLowerCase() === wanted) return true;
    }
    return false;
  }

  async insertPlayerIfMissing(player: ChessPlayerRecord) {
    const existing = this.state.players.get(player.uid);
    if (existing) return { ...existing };
    if (await this.isNicknameTaken(player.nickname, player.uid)) throw new NicknameTakenError();
    this.state.players.set(player.uid, { ...player });
    return { ...player };
  }

  async updatePlayer(
    uid: string,
    patch: Partial<Pick<ChessPlayerRecord, "nickname" | "rating" | "games">>,
    now: Date,
  ) {
    const row = this.state.players.get(uid);
    if (!row) return;
    if (patch.nickname !== undefined && (await this.isNicknameTaken(patch.nickname, uid))) {
      throw new NicknameTakenError();
    }
    this.state.players.set(uid, { ...row, ...patch, updatedAt: now });
  }

  async anonymisePlayer(uid: string, anonymousUid: string, nickname: string, now: Date) {
    const player = this.state.players.get(uid);
    if (player) {
      this.state.players.delete(uid);
      this.state.players.set(anonymousUid, {
        ...player,
        uid: anonymousUid,
        nickname,
        updatedAt: now,
      });
    }
    for (const [id, match] of Array.from(this.state.matches.entries())) {
      if (match.whiteUid !== uid && match.blackUid !== uid) continue;
      const swap = (value: string | null) => (value === uid ? anonymousUid : value);
      const next = {
        ...match,
        whiteUid: swap(match.whiteUid) as string,
        blackUid: swap(match.blackUid) as string,
        drawOfferBy: swap(match.drawOfferBy),
        rematchOfferBy: swap(match.rematchOfferBy),
        updatedAt: now,
      };
      const tag = match.whiteUid === uid ? "White" : "Black";
      next.pgn = next.pgn.replace(new RegExp(`\\[${tag} "[^\\n]*"\\]`), `[${tag} "${nickname}"]`);
      this.state.matches.set(id, next);
      for (const event of this.state.events.get(id) ?? []) {
        if (event.actorUid === uid) event.actorUid = anonymousUid;
        if (event.type !== "started") continue;
        for (const side of ["white", "black"] as const) {
          const entry = event.payload[side] as { uid?: string; nickname?: string } | undefined;
          if (entry?.uid === uid) event.payload[side] = { ...entry, uid: anonymousUid, nickname };
        }
      }
    }
    for (const [code, room] of Array.from(this.state.rooms.entries())) {
      if (room.hostUid === uid) this.state.rooms.set(code, { ...room, hostUid: anonymousUid });
      else if (room.guestUid === uid)
        this.state.rooms.set(code, { ...room, guestUid: anonymousUid });
    }
    for (const [id, ticket] of Array.from(this.state.tickets.entries())) {
      if (ticket.uid === uid)
        this.state.tickets.set(id, { ...ticket, uid: anonymousUid, updatedAt: now });
    }
  }

  async getMatch(id: string) {
    const row = this.state.matches.get(id);
    return row ? { ...row } : null;
  }

  async insertMatch(match: ChessMatchRecord) {
    if (this.state.matches.has(match.id)) throw new Error("duplicate chess match id");
    this.state.matches.set(match.id, { ...match });
    this.state.events.set(match.id, []);
  }

  async updateMatch(id: string, patch: Partial<ChessMatchRecord>, now: Date) {
    const row = this.state.matches.get(id);
    if (row) this.state.matches.set(id, { ...row, ...patch, updatedAt: now });
  }

  async listActiveMatchesFor(uid: string, limit: number) {
    return Array.from(this.state.matches.values())
      .filter((m) => m.status === "active" && (m.whiteUid === uid || m.blackUid === uid))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit)
      .map((m) => ({ ...m }));
  }

  async listDueMatches(now: Date, limit: number) {
    return Array.from(this.state.matches.values())
      .filter((m) => m.status === "active" && m.deadlineAt && m.deadlineAt <= now)
      .sort((a, b) => (a.deadlineAt?.getTime() ?? 0) - (b.deadlineAt?.getTime() ?? 0))
      .slice(0, limit)
      .map((m) => ({ ...m }));
  }

  async listInactiveUntimedMatches(turnStartedBefore: Date, limit: number) {
    return Array.from(this.state.matches.values())
      .filter(
        (m) =>
          m.status === "active" &&
          m.baseSeconds === 0 &&
          m.movesUci.includes(" ") &&
          m.turnStartedAt <= turnStartedBefore,
      )
      .sort((a, b) => a.turnStartedAt.getTime() - b.turnStartedAt.getTime())
      .slice(0, limit)
      .map((m) => ({ ...m }));
  }

  async appendEvent(matchId: string, seq: number, event: NewChessEvent, now: Date) {
    const log = this.state.events.get(matchId);
    if (!log) throw new Error("unknown chess match");
    const last = log[log.length - 1]?.seq ?? 0;
    if (seq !== last + 1) throw new Error(`chess event seq conflict: ${seq} after ${last}`);
    if (event.clientId && log.some((e) => e.clientId === event.clientId)) {
      throw new Error("duplicate chess client id");
    }
    const row: ChessMatchEvent = {
      matchId,
      seq,
      type: event.type,
      actorUid: event.actorUid,
      clientId: event.clientId ?? null,
      payload: event.payload,
      createdAt: now.toISOString(),
    };
    log.push(row);
    return { ...row };
  }

  async listEvents(matchId: string, afterSeq: number, limit: number) {
    return (this.state.events.get(matchId) ?? [])
      .filter((e) => e.seq > afterSeq)
      .slice(0, limit)
      .map((e) => ({ ...e }));
  }

  async findEventByClientId(matchId: string, clientId: string) {
    const row = (this.state.events.get(matchId) ?? []).find((e) => e.clientId === clientId);
    return row ? { ...row } : null;
  }

  async countEvents(matchId: string, type: ChessEventType, actorUid: string) {
    return (this.state.events.get(matchId) ?? []).filter(
      (e) => e.type === type && e.actorUid === actorUid,
    ).length;
  }

  async getRoom(code: string) {
    const row = this.state.rooms.get(code);
    return row ? { ...row } : null;
  }

  async insertRoom(room: ChessRoomRecord) {
    if (this.state.rooms.has(room.code)) throw new Error("duplicate chess room code");
    if (
      room.idempotencyKey &&
      (await this.findRoomByIdempotencyKey(room.hostUid, room.idempotencyKey))
    ) {
      return false;
    }
    this.state.rooms.set(room.code, { ...room });
    return true;
  }

  async findRoomByIdempotencyKey(hostUid: string, key: string) {
    const row = Array.from(this.state.rooms.values()).find(
      (r) => r.hostUid === hostUid && r.idempotencyKey === key,
    );
    return row ? { ...row } : null;
  }

  async updateRoom(code: string, patch: Partial<ChessRoomRecord>) {
    const row = this.state.rooms.get(code);
    if (row) this.state.rooms.set(code, { ...row, ...patch });
  }

  async listOpenRoomsFor(hostUid: string) {
    return Array.from(this.state.rooms.values())
      .filter((r) => r.hostUid === hostUid && r.status === "open")
      .map((r) => ({ ...r }));
  }

  async listExpiredRooms(now: Date, limit: number) {
    return Array.from(this.state.rooms.values())
      .filter((r) => r.status === "open" && r.expiresAt <= now)
      .slice(0, limit)
      .map((r) => ({ ...r }));
  }

  async getTicket(id: string) {
    const row = this.state.tickets.get(id);
    return row ? { ...row } : null;
  }

  async insertTicket(ticket: ChessTicketRecord) {
    if (
      ticket.idempotencyKey &&
      (await this.findTicketByIdempotencyKey(ticket.uid, ticket.idempotencyKey))
    ) {
      return false;
    }
    this.state.tickets.set(ticket.id, { ...ticket });
    return true;
  }

  async findTicketByIdempotencyKey(uid: string, key: string) {
    const row = Array.from(this.state.tickets.values()).find(
      (t) => t.uid === uid && t.idempotencyKey === key,
    );
    return row ? { ...row } : null;
  }

  async updateTicket(id: string, patch: Partial<ChessTicketRecord>, now: Date) {
    const row = this.state.tickets.get(id);
    if (row) this.state.tickets.set(id, { ...row, ...patch, updatedAt: now });
  }

  async listWaitingTicketsFor(uid: string) {
    return Array.from(this.state.tickets.values())
      .filter((t) => t.uid === uid && t.status === "waiting")
      .map((t) => ({ ...t }));
  }

  async listWaitingTickets(
    control: { baseSeconds: number; incrementSeconds: number; rated: boolean },
    excludeUid: string | null,
    limit: number,
  ) {
    return Array.from(this.state.tickets.values())
      .filter(
        (t) =>
          t.status === "waiting" &&
          t.baseSeconds === control.baseSeconds &&
          t.incrementSeconds === control.incrementSeconds &&
          t.rated === control.rated &&
          t.uid !== excludeUid,
      )
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .slice(0, limit)
      .map((t) => ({ ...t }));
  }

  async listAllWaitingTickets(limit: number) {
    return Array.from(this.state.tickets.values())
      .filter((t) => t.status === "waiting")
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .slice(0, limit)
      .map((t) => ({ ...t }));
  }

  async getTrainingDaily(uid: string, date: string) {
    const row = this.state.training.get(`${uid}|${date}`);
    return row ? { ...row } : null;
  }

  async insertTrainingDaily(entry: ChessTrainingDailyRecord) {
    const key = `${entry.uid}|${entry.date}`;
    if (this.state.training.has(key)) return false;
    this.state.training.set(key, { ...entry });
    return true;
  }

  /** Live players' attempts of one day, best first. */
  private rankedTraining(date: string): ChessTrainingLeaderboardRow[] {
    const rows: ChessTrainingLeaderboardRow[] = [];
    for (const entry of Array.from(this.state.training.values())) {
      if (entry.date !== date || entry.uid.startsWith(DELETED_PLAYER_UID_PREFIX)) continue;
      const player = this.state.players.get(entry.uid);
      if (!player) continue;
      rows.push({
        uid: entry.uid,
        nickname: player.nickname,
        accuracy: entry.accuracy,
        durationMs: entry.durationMs,
        createdAt: entry.createdAt,
      });
    }
    return rows.sort(
      (a, b) =>
        b.accuracy - a.accuracy ||
        a.durationMs - b.durationMs ||
        a.createdAt.getTime() - b.createdAt.getTime() ||
        (a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0),
    );
  }

  async listTrainingLeaderboard(date: string, limit: number) {
    return this.rankedTraining(date).slice(0, limit);
  }

  async trainingRankOf(entry: ChessTrainingDailyRecord) {
    const index = this.rankedTraining(entry.date).findIndex((row) => row.uid === entry.uid);
    return index + 1;
  }

  async deleteTrainingFor(uid: string) {
    for (const [key, entry] of Array.from(this.state.training.entries())) {
      if (entry.uid === uid) this.state.training.delete(key);
    }
  }
}
