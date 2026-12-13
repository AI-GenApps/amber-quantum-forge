import type { VariantId } from "@web-games/solitaire-core";

/// Wire and record types of the optional Solitaire online layer
/// (docs-internal/architecture/solitaire-online.md).

export type SolitaireAccountKind = "guest" | "apple" | "google" | "other";

export interface SolitaireAccountWire {
  kind: SolitaireAccountKind;
}

export interface SolitairePlayerRecord {
  uid: string;
  displayName: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SolitaireProfileWire {
  displayName: string;
  createdAt: string;
}

export interface SolitaireSaveRecord {
  uid: string;
  schemaVersion: number;
  payload: unknown;
  revision: number;
  updatedAt: Date;
}

export interface SolitaireSaveWire {
  revision: number;
  schemaVersion: number;
  payload: unknown;
  updatedAt: string;
}

export interface SolitaireDailyResultRecord {
  uid: string;
  date: string;
  variant: VariantId;
  seed: number;
  moves: number;
  timeMs: number;
  score: number;
  moveList: string;
  createdAt: Date;
}

export interface SolitaireLeaderboardRow {
  rank: number;
  uid: string;
  displayName: string;
  moves: number;
  timeMs: number;
  score: number;
}

export interface SolitaireLeaderboardEntryWire {
  rank: number;
  displayName: string;
  moves: number;
  timeMs: number;
  score: number;
  you: boolean;
}

export interface SolitaireLeaderboardWire {
  date: string;
  variant: VariantId;
  total: number;
  entries: SolitaireLeaderboardEntryWire[];
  /** The caller's own row (with its rank) even when outside the top entries; null when none. */
  you: SolitaireLeaderboardEntryWire | null;
}

/** Largest accepted `PUT /save` body, in bytes. */
export const MAX_SAVE_BODY_BYTES = 128 * 1024;
/** Largest accepted `POST /daily/result` body, in bytes. */
export const MAX_RESULT_BODY_BYTES = 32 * 1024;
/** Longest accepted move list in moves (3 characters each). */
export const MAX_DAILY_MOVES = 4000;
export const MIN_DISPLAY_NAME = 2;
export const MAX_DISPLAY_NAME = 20;
export const DEFAULT_LEADERBOARD_LIMIT = 20;
export const MAX_LEADERBOARD_LIMIT = 100;
/** A result is accepted for the current UTC day and this many days before it. */
export const DAILY_GRACE_DAYS = 1;
/** Fastest believable time per move; below this a result is rejected as implausible. */
export const MIN_MS_PER_MOVE = 50;
export const MIN_TIME_MS = 1000;
export const MAX_TIME_MS = 24 * 60 * 60 * 1000;
