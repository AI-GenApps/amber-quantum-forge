import type {
  SolitaireDailyResultRecord,
  SolitaireLeaderboardRow,
  SolitairePlayerRecord,
  SolitaireSaveRecord,
} from "./contracts";

export type SaveWriteOutcome =
  | { ok: true; record: SolitaireSaveRecord }
  | { ok: false; current: SolitaireSaveRecord | null };

export interface LeaderboardPage {
  total: number;
  entries: SolitaireLeaderboardRow[];
  /** The caller's row with its rank, regardless of the page; null when the caller has none. */
  you: SolitaireLeaderboardRow | null;
}

/**
 * Persistence of the Solitaire online layer. `DrizzleSolitaireStore` runs it on Postgres;
 * `InMemorySolitaireStore` backs the route tests. Every method is a single atomic statement
 * except `deleteAll`, which removes the uid's rows from every table in one transaction.
 */
export interface SolitaireStore {
  getPlayer(uid: string): Promise<SolitairePlayerRecord | null>;
  /** Inserts the player unless one exists; returns the stored row either way. */
  insertPlayerIfMissing(player: SolitairePlayerRecord): Promise<SolitairePlayerRecord>;
  updateDisplayName(
    uid: string,
    displayName: string,
    now: Date,
  ): Promise<SolitairePlayerRecord | null>;

  getSave(uid: string): Promise<SolitaireSaveRecord | null>;
  /**
   * Compare-and-set: succeeds only when the stored revision equals `baseRevision` (0 means no
   * row yet), writing revision `baseRevision + 1`. Otherwise returns the current row.
   */
  writeSave(
    uid: string,
    baseRevision: number,
    schemaVersion: number,
    payload: unknown,
    now: Date,
  ): Promise<SaveWriteOutcome>;

  getDailyResult(
    uid: string,
    date: string,
    variant: string,
  ): Promise<SolitaireDailyResultRecord | null>;
  /** Inserts the result unless (uid, date, variant) exists; false when it already did. */
  insertDailyResult(result: SolitaireDailyResultRecord): Promise<boolean>;
  leaderboard(date: string, variant: string, limit: number, uid: string): Promise<LeaderboardPage>;

  /** Removes every row of the uid from every Solitaire table; idempotent. */
  deleteAll(uid: string): Promise<void>;
}
