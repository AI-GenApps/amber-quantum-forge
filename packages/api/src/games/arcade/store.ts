/** Persistence of the arcade backend. `DrizzleArcadeStore` is production, `InMemoryArcadeStore` tests and the dev server. */

export interface ArcadePlayerRecord {
  readonly uid: string;
  readonly gameId: string;
  readonly displayName: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface ArcadeSaveRow {
  readonly revision: number;
  readonly saveVersion: number;
  readonly payload: unknown;
  readonly updatedAt: Date;
}

export type PutSaveOutcome =
  | { readonly status: "ok"; readonly save: ArcadeSaveRow }
  /** `save` is the current row; null when none exists (the caller sent a non-zero base revision). */
  | { readonly status: "conflict"; readonly save: ArcadeSaveRow | null };

export interface DailyResultRow {
  readonly uid: string;
  readonly gameId: string;
  readonly date: string;
  readonly seed: number;
  readonly moves: string;
  readonly score: number;
  readonly best: number;
  readonly movesCount: number;
  readonly createdAt: Date;
}

export interface DailyEntryRow extends DailyResultRow {
  readonly displayName: string | null;
}

/** `kept`: an equal or better result of the player and day already exists, nothing changed. */
export type SubmitDailyOutcome =
  | { readonly status: "created" | "improved"; readonly result: DailyResultRow }
  | { readonly status: "kept"; readonly result: DailyResultRow };

export interface LeaderboardPage {
  readonly entries: readonly DailyEntryRow[];
  readonly total: number;
}

export interface ArcadeStore {
  /** The profile row, created on first call. */
  ensurePlayer(uid: string, gameId: string, now: Date): Promise<ArcadePlayerRecord>;
  setDisplayName(
    uid: string,
    gameId: string,
    displayName: string | null,
    now: Date,
  ): Promise<ArcadePlayerRecord>;

  getSave(uid: string, gameId: string): Promise<ArcadeSaveRow | null>;
  /**
   * Optimistic concurrency, atomic: writes revision `baseRevision + 1` only when the stored
   * revision is exactly `baseRevision` (0 meaning "no save yet").
   */
  putSave(
    uid: string,
    gameId: string,
    baseRevision: number,
    save: { saveVersion: number; payload: unknown },
    now: Date,
  ): Promise<PutSaveOutcome>;

  /** Stores a replay-validated result unless the player already holds an equal or better one that day. */
  submitDaily(result: DailyResultRow): Promise<SubmitDailyOutcome>;
  getDaily(uid: string, gameId: string, date: string): Promise<DailyResultRow | null>;
  /** Score descending, then fewer moves, then earlier, then uid. */
  leaderboard(gameId: string, date: string, limit: number): Promise<LeaderboardPage>;
  /** 1-based position in the leaderboard ordering, or null when the player has no result that day. */
  rankOf(uid: string, gameId: string, date: string): Promise<number | null>;

  /** Deletes every arcade row of the player: one game, or all games when `gameId` is omitted. */
  deletePlayerData(uid: string, gameId?: string): Promise<void>;
  /** True while the player still has any arcade row in any game. */
  hasAnyData(uid: string): Promise<boolean>;
}

/** Leaderboard order, shared by the in-memory store and the tests. Negative: `a` ranks above `b`. */
export const compareResults = (a: DailyResultRow, b: DailyResultRow): number =>
  b.score - a.score ||
  a.movesCount - b.movesCount ||
  a.createdAt.getTime() - b.createdAt.getTime() ||
  (a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0);
