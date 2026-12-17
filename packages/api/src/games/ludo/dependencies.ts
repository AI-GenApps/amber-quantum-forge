/// Dependency-injection wiring for Ludo (task 22), mirroring
/// `packages/api/src/games/merge-relay/dependencies.ts`'s style: a small
/// set of factories that pick the real adapter in production and a
/// fake/no-op one otherwise, so `routes.ts`/`cron-routes.ts` never
/// construct `FirestoreMatchViewPublisher`/`NullMatchViewPublisher`
/// directly. With the relay configured it also fans each view out to the relay (epic 33).
import type { MatchTransport } from "@repo/match-core";
import { hasFirebaseAdminConfig } from "../../firebase/admin";
import { NullTransport, sharedMatchTransport } from "../match/transport";
import {
  FirestoreMatchViewCleaner,
  type MatchViewCleaner,
  NullMatchViewCleaner,
} from "./firestore-match-view-cleanup";
import { FirestoreMatchViewPublisher } from "./firestore-match-view-publisher";
import { type MatchViewPublisher, NullMatchViewPublisher } from "./match-view-publisher";
import { FanoutMatchViewPublisher, RelayMatchViewPublisher } from "./relay-match-view-publisher";

/**
 * Picks `FirestoreMatchViewPublisher` when Firebase Admin's env vars
 * (`FIREBASE_PROJECT_ID`/`FIREBASE_CLIENT_EMAIL`/`FIREBASE_PRIVATE_KEY`)
 * are present, `NullMatchViewPublisher` otherwise. Never throws: this is
 * the one call site allowed to check `hasFirebaseAdminConfig()` instead of
 * letting a missing config crash the server the way `getFirebaseAdmin()`
 * does for auth (see `match-view-publisher.ts`'s doc comment).
 */
export function resolveMatchViewPublisher(
  relay: MatchTransport = sharedMatchTransport(),
): MatchViewPublisher {
  const mirror = hasFirebaseAdminConfig()
    ? new FirestoreMatchViewPublisher()
    : new NullMatchViewPublisher();
  // With the relay off (MATCH_RELAY_URL unset) this is exactly the Firestore-or-null publisher
  // of before: no behaviour change.
  if (relay instanceof NullTransport) return mirror;
  return new FanoutMatchViewPublisher([mirror, new RelayMatchViewPublisher(relay)]);
}

/**
 * The cron's cleaner of terminal matches' Firestore mirrors: real when Firebase Admin is
 * configured, a no-op otherwise (nothing was published, so nothing exists to clean).
 */
export function resolveMatchViewCleaner(): MatchViewCleaner {
  return hasFirebaseAdminConfig() ? new FirestoreMatchViewCleaner() : new NullMatchViewCleaner();
}
