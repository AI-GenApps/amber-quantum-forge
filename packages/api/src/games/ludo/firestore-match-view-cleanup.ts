/// Removes the Firestore mirror of terminal (finished / abandoned) Ludo matches after a grace period.
///
/// Why this exists: `FirestoreMatchViewPublisher` writes one `access/{uid}` document per human seat
/// under every match document, and nothing removed them, so the collection grew by one document per
/// player per match forever (and each carries a Firebase uid in its path).
///
/// Design: when `publish()` sees a terminal view it also writes a marker
/// (`matchViewCleanup/{matchId}`, `delete_after` = now + `LUDO_TERMINAL_VIEW_GRACE_MS`). This sweep,
/// run from the existing Ludo cron (`cron-routes.ts`, every minute), queries the markers that are
/// due and deletes, per match: the `access/*` documents, the match document, then the marker. The
/// marker goes last, so a failure at any step leaves it in place and the next run retries.
///
/// Why not a direct Firestore scan of terminal matches: that needs a composite index (status +
/// age) which would have to be deployed with the rules; the marker query is a single-field range.
/// Why not delete the access documents at the terminal publish: clients must still be able to read
/// the final snapshot (see `LUDO_TERMINAL_VIEW_GRACE_MS`).
///
/// Known gap: a terminal publish that failed (Firestore outage) leaves no marker, so that match's
/// documents are not swept; the failure is logged by `publishMatchView`, and the match stays
/// readable to its players until an operator removes it.
import { getFirestore } from "../../firebase/admin";
import type { LudoEnvironment } from "./contracts";
import { LUDO_APP_ID } from "./contracts";
import {
  ludoMatchAccessCollectionPath,
  ludoMatchViewCleanupCollectionPath,
  ludoMatchViewCollectionPath,
} from "./firestore-match-view-publisher";

/** The surface of Firestore this module needs, declared locally so tests can supply a fake. */
export interface FirestoreCleanupDocumentRef {
  readonly id: string;
  delete(): Promise<unknown>;
}

export interface FirestoreCleanupCollection {
  doc(id: string): { delete(): Promise<unknown> };
  /** Includes documents that only exist as the parent of a subcollection, as Admin SDK does. */
  listDocuments(): Promise<FirestoreCleanupDocumentRef[]>;
  where(
    field: string,
    op: "<=",
    value: string,
  ): { limit(n: number): { get(): Promise<{ docs: { id: string }[] }> } };
}

export interface FirestoreCleanupClient {
  collection(path: string): FirestoreCleanupCollection;
}

export interface MatchViewCleanupResult {
  /** Matches whose mirror was fully removed. */
  deleted: number;
  /** Matches that failed (logged); their markers stay, so the next sweep retries them. */
  failed: number;
}

/** Port for the cron sweep: a no-op when Firestore is unconfigured, a fake in tests. */
export interface MatchViewCleaner {
  sweepTerminal(environment: LudoEnvironment): Promise<MatchViewCleanupResult>;
}

export class NullMatchViewCleaner implements MatchViewCleaner {
  async sweepTerminal(): Promise<MatchViewCleanupResult> {
    return { deleted: 0, failed: 0 };
  }
}

/** Bounds one invocation's work, like the other cron sweeps (`LUDO_SWEEP_BATCH_LIMIT`). */
export const LUDO_VIEW_CLEANUP_BATCH_LIMIT = 50;

/**
 * Deletes everything Firestore holds for one match, access documents first (a Firestore delete
 * does not cascade to subcollections), then the match document, then its cleanup marker. Deleting
 * a document that does not exist succeeds, so it is safe to repeat.
 */
export async function deleteMatchViewTree(
  client: FirestoreCleanupClient,
  appId: string,
  environment: LudoEnvironment,
  matchId: string,
): Promise<void> {
  const accessDocs = await client
    .collection(ludoMatchAccessCollectionPath(appId, environment, matchId))
    .listDocuments();
  await Promise.all(accessDocs.map((doc) => doc.delete()));
  await client.collection(ludoMatchViewCollectionPath(appId, environment)).doc(matchId).delete();
  await client
    .collection(ludoMatchViewCleanupCollectionPath(appId, environment))
    .doc(matchId)
    .delete();
}

export class FirestoreMatchViewCleaner implements MatchViewCleaner {
  private readonly explicitClient: FirestoreCleanupClient | undefined;

  constructor(
    client?: FirestoreCleanupClient,
    private readonly now: () => number = Date.now,
  ) {
    this.explicitClient = client;
  }

  private client(): FirestoreCleanupClient {
    return this.explicitClient ?? (getFirestore() as unknown as FirestoreCleanupClient);
  }

  async sweepTerminal(environment: LudoEnvironment): Promise<MatchViewCleanupResult> {
    const client = this.client();
    const due = await client
      .collection(ludoMatchViewCleanupCollectionPath(LUDO_APP_ID, environment))
      .where("delete_after", "<=", new Date(this.now()).toISOString())
      .limit(LUDO_VIEW_CLEANUP_BATCH_LIMIT)
      .get();
    const result: MatchViewCleanupResult = { deleted: 0, failed: 0 };
    for (const { id: matchId } of due.docs) {
      try {
        await deleteMatchViewTree(client, LUDO_APP_ID, environment, matchId);
        result.deleted += 1;
      } catch (error) {
        result.failed += 1;
        console.error(
          JSON.stringify({
            event: "ludo_match_view_cleanup_failed",
            environment,
            matchId,
            name: error instanceof Error ? error.name : typeof error,
            message: (error instanceof Error ? error.message : String(error)).slice(0, 500),
          }),
        );
      }
    }
    return result;
  }
}
