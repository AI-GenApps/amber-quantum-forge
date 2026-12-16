/// Wire and domain types for the online chess backend. See
/// `docs-internal/architecture/chess-online.md`.

export type ChessColor = "white" | "black";
export type ChessResult = "1-0" | "0-1" | "1/2-1/2";
type ChessMatchStatus = "active" | "finished" | "aborted";
export type ChessMatchOrigin = "quickmatch" | "room" | "rematch";

export type ChessEndReason =
  | "checkmate"
  | "stalemate"
  | "insufficient_material"
  | "fifty_move"
  | "threefold"
  | "resign"
  | "timeout"
  | "timeout_vs_insufficient"
  | "draw_agreement"
  | "aborted"
  | "first_move_timeout"
  | "abandoned";

export interface ChessTimeControl {
  /** Initial clock in seconds; 0 means untimed. */
  baseSeconds: number;
  incrementSeconds: number;
}

/** Limits for custom controls (the presets all sit inside them). */
export const MAX_BASE_SECONDS = 3 * 60 * 60;
export const MAX_INCREMENT_SECONDS = 60;

/** Initial Elo rating of an online player and its floor. */
export const START_RATING = 1200;
export const RATING_FLOOR = 100;
/** K=32 below this many rated games (provisional), else K=20. */
export const PROVISIONAL_GAMES = 30;
export const K_PROVISIONAL = 32;
export const K_ESTABLISHED = 20;

/** At most this much of the measured transport delay is credited back per move. */
export const LAG_CREDIT_CAP_MS = 300;
/** While fewer than two plies are played the clock is stopped; the side to move has this long. */
export const FIRST_MOVE_WINDOW_MS = 60_000;
export const ROOM_TTL_MS = 15 * 60_000;
export const TICKET_TTL_MS = 120_000;
/** Rating window of a quick-match ticket: 100 at once, +50 every 5 s, never above 1000. */
export const MATCH_WINDOW_BASE = 100;
export const MATCH_WINDOW_STEP = 50;
export const MATCH_WINDOW_STEP_MS = 5_000;
export const MATCH_WINDOW_MAX = 1000;
export const MAX_CHAT_PER_PLAYER = 20;

/**
 * Untimed games have no clock, so a game nobody moves in is ended after this long without a
 * move: `abandoned`, won by the player who is not on move. Timed games never use it (the clock
 * decides).
 */
export const UNTIMED_INACTIVITY_MS = 72 * 60 * 60_000;
/** An abandoned game shorter than this many plies is unrated (no Elo change), whatever its flag. */
export const ABANDON_RATED_MIN_PLIES = 10;
/** How often a waiting ticket is offered to the pairing logic again (the rating window widens). */
export const TICKET_PAIR_RETRY_MS = 10_000;

/** Per-player caps on what can be open at once. */
export interface ChessLimits {
  /** Active quick matches (a new quick match is refused while one is running). */
  activeQuickMatches: number;
  /** Open (unexpired) rooms hosted at once. */
  openRooms: number;
}
export const DEFAULT_CHESS_LIMITS: ChessLimits = { activeQuickMatches: 1, openRooms: 3 };

/** A server bot's persona. Shown exactly like a person's name and rating. Server only. */
export interface ChessBotPersona {
  name: string;
  avatarId: string;
  rating: number;
}

export const CHAT_PHRASES = [
  "good_luck",
  "good_game",
  "well_played",
  "nice_move",
  "thanks",
  "oops",
  "hurry_up",
  "take_your_time",
  "rematch_please",
  "sorry_connection",
] as const;
export type ChessChatPhrase = (typeof CHAT_PHRASES)[number];

export type ChessEventType =
  | "started"
  | "move"
  | "ended"
  | "draw_offered"
  | "draw_declined"
  | "rematch_offered"
  | "rematch_accepted"
  | "chat";

export interface ChessMatchEvent {
  matchId: string;
  seq: number;
  type: ChessEventType;
  actorUid: string | null;
  clientId: string | null;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface ChessPlayerRecord {
  uid: string;
  nickname: string;
  rating: number;
  games: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ChessMatchRecord extends ChessTimeControl {
  id: string;
  whiteUid: string;
  blackUid: string;
  status: ChessMatchStatus;
  result: ChessResult | null;
  reason: ChessEndReason | null;
  fen: string;
  movesUci: string;
  pgn: string;
  whiteMs: number;
  blackMs: number;
  turnStartedAt: Date;
  deadlineAt: Date | null;
  seq: number;
  rated: boolean;
  origin: ChessMatchOrigin;
  drawOfferBy: string | null;
  rematchOfferBy: string | null;
  rematchMatchId: string | null;
  /** The colour a server bot plays; null when two people play. Never sent to a client. */
  botColor: ChessColor | null;
  botPersona: ChessBotPersona | null;
  whiteRatingBefore: number;
  blackRatingBefore: number;
  whiteRatingAfter: number | null;
  blackRatingAfter: number | null;
  createdAt: Date;
  updatedAt: Date;
}

type ChessRoomStatus = "open" | "matched" | "cancelled" | "expired";
export type ChessHostColor = ChessColor | "random";

export interface ChessRoomRecord extends ChessTimeControl {
  code: string;
  hostUid: string;
  guestUid: string | null;
  rated: boolean;
  hostColor: ChessHostColor;
  status: ChessRoomStatus;
  matchId: string | null;
  expiresAt: Date;
  /** Client key that makes a retried create return this room. */
  idempotencyKey: string | null;
  createdAt: Date;
}

type ChessTicketStatus = "waiting" | "matched" | "cancelled" | "expired";

export interface ChessTicketRecord extends ChessTimeControl {
  id: string;
  uid: string;
  rated: boolean;
  rating: number;
  status: ChessTicketStatus;
  matchId: string | null;
  /** Client key that makes a retried create return this ticket. */
  idempotencyKey: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ChessProfileWire {
  uid: string;
  nickname: string;
  rating: number;
  games: number;
  provisional: boolean;
}

/** How the signed-in identity was created, for "Saved with Apple" style copy. Never carries email or name. */
export type ChessAccountKind = "guest" | "apple" | "google" | "other";

export interface ChessAccountWire {
  kind: ChessAccountKind;
}

/** Nickname every anonymised (deleted) player carries in opponents' history. */
export const DELETED_PLAYER_NICKNAME = "Deleted player";

/** Prefix of the throwaway uid a deleted player is re-keyed to; it is never a valid session uid. */
export const DELETED_PLAYER_UID_PREFIX = "deleted:";

export interface ChessMatchWire {
  id: string;
  seq: number;
  status: ChessMatchStatus;
  result: ChessResult | null;
  reason: ChessEndReason | null;
  rated: boolean;
  origin: ChessMatchOrigin;
  timeControl: ChessTimeControl;
  white: { uid: string; nickname: string; rating: number };
  black: { uid: string; nickname: string; rating: number };
  yourColor: ChessColor | null;
  turn: ChessColor;
  fen: string;
  moves: string[];
  pgn: string;
  clock: {
    whiteMs: number;
    blackMs: number;
    running: boolean;
    turnStartedAt: string;
    deadlineAt: string | null;
    serverNow: string;
  };
  drawOfferBy: ChessColor | null;
  rematch: { offeredBy: ChessColor | null; matchId: string | null };
  ratingChange: { white: number; black: number } | null;
  createdAt: string;
}

export interface ChessRoomWire {
  code: string;
  status: ChessRoomStatus;
  host: { uid: string; nickname: string };
  timeControl: ChessTimeControl;
  rated: boolean;
  hostColor: ChessHostColor;
  matchId: string | null;
  expiresAt: string;
  invite: { v: 1; game: "chess"; code: string; path: string; url: string | null };
}

export interface ChessTicketWire {
  id: string;
  status: ChessTicketStatus;
  matchId: string | null;
  timeControl: ChessTimeControl;
  rated: boolean;
  rating: number;
  /** Current rating window in Elo points. */
  window: number;
  expiresAt: string;
}

// ---- memory training: Daily challenge leaderboard -------------------------

/** Shortest and longest `durationMs` a Daily submission is credited with. */
export const TRAINING_MIN_DURATION_MS = 1_000;
export const TRAINING_MAX_DURATION_MS = 30 * 60_000;
export const TRAINING_LEADERBOARD_DEFAULT_LIMIT = 50;
export const TRAINING_LEADERBOARD_MAX_LIMIT = 100;

export interface ChessTrainingDailyRecord {
  uid: string;
  /** `YYYY-MM-DD`. */
  date: string;
  generatorVersion: number;
  accuracy: number;
  durationMs: number;
  placement: string;
  createdAt: Date;
}

/** A stored attempt joined with the live player's username. */
export interface ChessTrainingLeaderboardRow {
  uid: string;
  nickname: string;
  accuracy: number;
  durationMs: number;
  createdAt: Date;
}

export interface ChessTrainingResultWire {
  date: string;
  accuracy: number;
  durationMs: number;
  /** 1-based position on that day's leaderboard. */
  rank: number;
  createdAt: string;
}

interface ChessTrainingEntryWire {
  rank: number;
  nickname: string;
  accuracy: number;
  durationMs: number;
  /** True for the caller's own row; never carries a uid. */
  you: boolean;
}

export interface ChessTrainingLeaderboardWire {
  date: string;
  generatorVersion: number;
  entries: ChessTrainingEntryWire[];
  /** The caller's own result, or null (anonymous, or no submission that day). */
  you: ChessTrainingResultWire | null;
}
