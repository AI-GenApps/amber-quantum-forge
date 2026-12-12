/// The Ludo half of in-app account deletion (App Store guideline 5.1.1(v)).
/// Everything Ludo stores for a player is deleted, except the match records
/// other players share: there the uid is replaced with a `deleted:` placeholder.
import type { LudoEnvironment } from "./contracts";

export const LUDO_ENVIRONMENTS: readonly LudoEnvironment[] = ["debug", "staging", "production"];

/** RevenueCat events written by the sync route for a live subscription. Their
 * event id contains the uid, so they are deleted rather than anonymised. */
export const LUDO_SUBSCRIPTION_SYNC_EVENT_TYPE = "SYNC_SUBSCRIPTION_ACTIVE";

/** One match the player sits in. `live` means it can still change. */
export interface LudoAccountMatch {
  environment: LudoEnvironment;
  matchId: string;
  live: boolean;
}

export interface LudoAccountData {
  /** Every match, in every environment, that names `subject` on a seat. */
  matchesOf(subject: string): Promise<LudoAccountMatch[]>;
  /**
   * Deletes or anonymises every Ludo row of `subject` in every environment.
   * Running it again finds nothing left, so a retry is safe.
   *
   * In a live match the seat also gets one missed turn left, so the next
   * timeout forfeits it (or bot-fills a matchmaking seat) instead of making
   * the other players wait through three.
   */
  erase(subject: string, tombstone: string): Promise<void>;
}

export function isLiveLudoMatchStatus(status: string): boolean {
  return status === "waiting" || status === "active";
}
