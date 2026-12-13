/** The online API shared by the server (`packages/api/src/games/arcade`) and the client (`@web-games/arcade-online`). */

export const ARCADE_API_BASE = "/api/games/arcade";

export type SocialProvider = "apple" | "google";

/** Routes of one game; every call except the legal pages needs `Authorization: Bearer <api jwt>`. */
export const arcadeApiPaths = (gameId: string) => {
  const base = `${ARCADE_API_BASE}/${gameId}`;
  return {
    profile: `${base}/profile`,
    save: `${base}/save`,
    dailySubmit: `${base}/daily`,
    leaderboard: `${base}/daily/leaderboard`,
    account: `${base}/account`,
  } as const;
};

/** Hard limits both sides enforce. */
export const MAX_SAVE_PAYLOAD_BYTES = 256 * 1024;
export const LEADERBOARD_PAGE_SIZE = 50;
/** A daily result is accepted for today's UTC date and the day before (time zones). */
export const DAILY_SUBMIT_WINDOW_DAYS = 1;
export const MAX_DISPLAY_NAME_LENGTH = 24;

export interface ArcadeProfile {
  readonly gameId: string;
  readonly uid: string;
  readonly displayName: string | null;
  /** Apple and Google logins linked to this profile; empty for a guest. */
  readonly linkedProviders: readonly SocialProvider[];
  readonly createdAt: string;
}

/** The cloud copy of a player's save. `revision` rises by one on every accepted write. */
export interface ArcadeSaveRecord {
  readonly revision: number;
  /** The core's `saveVersion` when it was written. */
  readonly version: number;
  /** Opaque JSON; the core's `validateSave` is the only judge of it. */
  readonly payload: unknown;
  readonly updatedAt: string;
}

export interface GetSaveResponse {
  readonly save: ArcadeSaveRecord | null;
}

/** `baseRevision` is the revision the client last saw (0 for none). */
export interface PutSaveRequest {
  readonly baseRevision: number;
  readonly version: number;
  readonly payload: unknown;
}

/** `conflict` (HTTP 409): another device wrote first; `save` is the current cloud copy to merge. */
export type PutSaveResponse =
  | { readonly status: "ok"; readonly save: ArcadeSaveRecord }
  | { readonly status: "conflict"; readonly save: ArcadeSaveRecord };

/** `moves` is the core's `encodeMoves` output; the server replays it, it never trusts a score. */
export interface DailySubmitRequest {
  readonly date: string;
  readonly moves: string;
}

export interface DailySubmitResponse {
  /** False when the replay was invalid or the date is outside the window (HTTP 422 carries an error instead). */
  readonly accepted: boolean;
  readonly date: string;
  /** Server-computed from the replay. */
  readonly score: number;
  readonly best: number;
  readonly movesCount: number;
  readonly finished: boolean;
  /** True when this result replaced a lower earlier one of the same player and day. */
  readonly improved: boolean;
  readonly rank: number | null;
}

export interface LeaderboardEntry {
  readonly rank: number;
  readonly displayName: string;
  readonly score: number;
  readonly best: number;
  readonly movesCount: number;
  readonly isMe: boolean;
}

export interface LeaderboardResponse {
  readonly gameId: string;
  readonly date: string;
  readonly entries: readonly LeaderboardEntry[];
  readonly total: number;
  /** The caller's own entry when ranked, even outside `entries`. */
  readonly me: LeaderboardEntry | null;
}

export interface DeleteAccountResponse {
  readonly deleted: true;
}

export const ARCADE_ERROR_CODES = [
  "unauthorized",
  "bad_request",
  "unknown_game",
  "payload_too_large",
  "revision_conflict",
  "invalid_replay",
  "date_out_of_window",
  "rate_limited",
  "server_error",
] as const;

export type ArcadeErrorCode = (typeof ARCADE_ERROR_CODES)[number];

export interface ArcadeErrorBody {
  readonly error: { readonly code: ArcadeErrorCode; readonly message: string };
}
