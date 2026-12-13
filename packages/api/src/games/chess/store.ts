import type {
  ChessEventType,
  ChessMatchEvent,
  ChessMatchRecord,
  ChessPlayerRecord,
  ChessRoomRecord,
  ChessTicketRecord,
  ChessTrainingDailyRecord,
  ChessTrainingLeaderboardRow,
} from "./contracts";

export interface NewChessEvent {
  type: ChessEventType;
  actorUid: string | null;
  clientId?: string | null;
  payload: Record<string, unknown>;
}

/** The unique username index rejected a write; thrown by `insertPlayerIfMissing` and `updatePlayer`. */
export class NicknameTakenError extends Error {
  constructor() {
    super("nickname already taken");
  }
}

export type ChessMatchPatch = Partial<Omit<ChessMatchRecord, "id" | "createdAt">>;
export type ChessRoomPatch = Partial<Omit<ChessRoomRecord, "code" | "createdAt">>;
export type ChessTicketPatch = Partial<Omit<ChessTicketRecord, "id" | "createdAt">>;

/**
 * Operations available inside one atomic unit of work. Every method that
 * returns a row for modification (`getMatch`, `getRoom`, `getTicket`) takes a
 * row lock in the Drizzle implementation, so two requests acting on the same
 * match serialise on the match row.
 */
export interface ChessTx {
  getPlayer(uid: string): Promise<ChessPlayerRecord | null>;
  /**
   * Reads a player row and holds a row lock until the transaction ends. Callers
   * that read-modify-write rating/games must lock every player involved, in
   * ascending uid order, so concurrent endings for one player serialise and
   * cannot deadlock.
   */
  getPlayerForUpdate(uid: string): Promise<ChessPlayerRecord | null>;
  /**
   * Whether a live player other than `exceptUid` has this nickname (case-insensitive). Players
   * anonymised by account deletion (`deleted:` uids) never count.
   */
  isNicknameTaken(nickname: string, exceptUid: string): Promise<boolean>;
  /**
   * Insert-if-missing (never overwrites an existing profile). Throws `NicknameTakenError` when the
   * nickname belongs to someone else.
   */
  insertPlayerIfMissing(player: ChessPlayerRecord): Promise<ChessPlayerRecord>;
  /** Throws `NicknameTakenError` when a new nickname belongs to someone else. */
  updatePlayer(
    uid: string,
    patch: Partial<Pick<ChessPlayerRecord, "nickname" | "rating" | "games">>,
    now: Date,
  ): Promise<void>;

  /**
   * Account deletion: re-keys every row that names `uid` (player, matches, events,
   * rooms, tickets) to `anonymousUid`, renames the player to `nickname` and rewrites the
   * nickname embedded in `started` events and PGN headers. `uid` must not play again.
   */
  anonymisePlayer(uid: string, anonymousUid: string, nickname: string, now: Date): Promise<void>;

  getMatch(id: string): Promise<ChessMatchRecord | null>;
  insertMatch(match: ChessMatchRecord): Promise<void>;
  updateMatch(id: string, patch: ChessMatchPatch, now: Date): Promise<void>;
  /** Active matches of a player (either colour), newest first. */
  listActiveMatchesFor(uid: string, limit: number): Promise<ChessMatchRecord[]>;
  /** Active matches whose `deadlineAt` is at or before `now`, oldest deadline first. */
  listDueMatches(now: Date, limit: number): Promise<ChessMatchRecord[]>;

  /**
   * Appends an event with `seq = lastSeq + 1`. Callers pass the match's
   * current `seq`; the unique (matchId, seq) key makes a lost race fail loudly.
   */
  appendEvent(
    matchId: string,
    seq: number,
    event: NewChessEvent,
    now: Date,
  ): Promise<ChessMatchEvent>;
  listEvents(matchId: string, afterSeq: number, limit: number): Promise<ChessMatchEvent[]>;
  findEventByClientId(matchId: string, clientId: string): Promise<ChessMatchEvent | null>;
  countEvents(matchId: string, type: ChessEventType, actorUid: string): Promise<number>;

  getRoom(code: string): Promise<ChessRoomRecord | null>;
  insertRoom(room: ChessRoomRecord): Promise<void>;
  updateRoom(code: string, patch: ChessRoomPatch): Promise<void>;
  /** Open rooms hosted by a player. */
  listOpenRoomsFor(hostUid: string): Promise<ChessRoomRecord[]>;
  /** Open rooms with `expiresAt <= now`. */
  listExpiredRooms(now: Date, limit: number): Promise<ChessRoomRecord[]>;

  getTicket(id: string): Promise<ChessTicketRecord | null>;
  insertTicket(ticket: ChessTicketRecord): Promise<void>;
  updateTicket(id: string, patch: ChessTicketPatch, now: Date): Promise<void>;
  /** Waiting tickets of a player. */
  listWaitingTicketsFor(uid: string): Promise<ChessTicketRecord[]>;
  /** Waiting tickets of exactly this control, oldest first, optionally excluding one uid. */
  listWaitingTickets(
    control: { baseSeconds: number; incrementSeconds: number; rated: boolean },
    excludeUid: string | null,
    limit: number,
  ): Promise<ChessTicketRecord[]>;
  /** Every waiting ticket, oldest first (cron sweep). */
  listAllWaitingTickets(limit: number): Promise<ChessTicketRecord[]>;

  // ---- memory training: Daily challenge --------------------------------

  getTrainingDaily(uid: string, date: string): Promise<ChessTrainingDailyRecord | null>;
  /** Inserts the attempt unless `(uid, date)` already has one; false when it already had one. */
  insertTrainingDaily(entry: ChessTrainingDailyRecord): Promise<boolean>;
  /**
   * The day's best attempts of live players (never `deleted:` uids), ordered by accuracy
   * desc, duration asc, then submission time asc (uid as the last, stable tie-break).
   */
  listTrainingLeaderboard(date: string, limit: number): Promise<ChessTrainingLeaderboardRow[]>;
  /** 1-based rank of `entry` among that day's live players, in the leaderboard order. */
  trainingRankOf(entry: ChessTrainingDailyRecord): Promise<number>;
  /** Removes every training row of `uid` (account deletion). */
  deleteTrainingFor(uid: string): Promise<void>;
}

export interface ChessStore {
  /** Runs `fn` atomically; a thrown error rolls every write back. */
  transact<T>(fn: (tx: ChessTx) => Promise<T>): Promise<T>;
}
