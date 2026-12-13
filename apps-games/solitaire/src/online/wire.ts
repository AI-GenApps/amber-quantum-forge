import type { VariantId } from "@web-games/solitaire-core";

/** The shapes of `/api/games/solitaire` (docs-internal/architecture/solitaire-online.md). */
export type AccountKind = "guest" | "apple" | "google" | "other";

export interface WireProfile {
  readonly displayName: string;
  readonly createdAt: string;
  readonly account: { readonly kind: AccountKind };
}

export interface WireSave {
  readonly revision: number;
  readonly schemaVersion: number;
  readonly payload: unknown;
  readonly updatedAt: string;
}

export interface WireDailyResult {
  readonly date: string;
  readonly variant: VariantId;
  readonly moves: number;
  readonly timeMs: number;
  readonly score: number;
}

export interface WireSubmitted {
  readonly result: WireDailyResult;
  readonly rank: number | null;
  readonly total?: number;
}

export interface WireLeaderboardEntry {
  readonly rank: number;
  readonly displayName: string;
  readonly moves: number;
  readonly timeMs: number;
  readonly score: number;
  readonly you: boolean;
}

export interface WireLeaderboard {
  readonly date: string;
  readonly variant: VariantId;
  readonly total: number;
  readonly entries: readonly WireLeaderboardEntry[];
  readonly you: WireLeaderboardEntry | null;
}

export const KINDS: readonly AccountKind[] = ["guest", "apple", "google", "other"];
