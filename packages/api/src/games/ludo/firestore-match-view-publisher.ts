/// Real `MatchViewPublisher` adapter (task 22): mirrors a `LudoMatchView`
/// into Firestore at `games/{appId}/environments/{environment}/matches/{matchId}`
/// — one document per match, overwritten on every publish (the document is a
/// fast-mirror read model; `GET /:environment/matches/:matchId/state` and
/// `LudoStore` remain the ground truth, so no history/versioning is kept
/// here). Reuses `packages/api/src/firebase/admin.ts`'s existing lazy Admin
/// SDK init and credential env vars rather than initializing a second
/// Firebase app.
import { getFirestore } from "../../firebase/admin";
import { isLiveLudoMatchStatus } from "./account-data";
import { isServerBotSubject } from "./bot-mover";
import type { LudoEnvironment, LudoMatchView } from "./contracts";
import type { MatchViewPublisher } from "./match-view-publisher";
import { matchViewToWire } from "./wire";

/**
 * Minimal Firestore surface this adapter needs. Declared locally (rather
 * than importing `firebase-admin`'s `Firestore`/`DocumentReference` types
 * everywhere) so `firestore-match-view-publisher.test.ts` can supply a fake
 * client — a plain object satisfying this shape — without real Firestore
 * credentials or the Admin SDK's network behavior.
 */
export interface FirestoreLikeClient {
  collection(path: string): FirestoreLikeCollection;
}

export interface FirestoreLikeCollection {
  doc(id: string): FirestoreLikeDocument;
}

export interface FirestoreLikeDocument {
  set(data: Record<string, unknown>): Promise<unknown>;
}

/**
 * The exact collection path documents are written to:
 * `games/{appId}/environments/{environment}/matches`, with the match id as
 * the document id. A Firestore collection path must have an ODD number of
 * segments (collection/doc/collection/...), so this has 5 and the document
 * path has 6. The literal for `ludo` is pinned in
 * `apps-native/games/ludo/firebase/match-view-path.json`, which this
 * adapter's test, the Flutter client's test and the rules tests all read, so
 * the server, client and rules cannot drift apart.
 */
export function ludoMatchViewCollectionPath(appId: string, environment: LudoEnvironment): string {
  return `games/${appId}/environments/${environment}/matches`;
}

/**
 * The collection of per-uid access documents of one match:
 * `games/{appId}/environments/{environment}/matches/{matchId}/access`. A player may read the
 * match document exactly when the document `access/{their uid}` exists (`exists()` in
 * `apps-native/games/ludo/firebase/firestore.rules`). The access documents themselves are
 * never readable by a client, so no co-player uid (real or padded) appears in anything a
 * client can read.
 */
export function ludoMatchAccessCollectionPath(
  appId: string,
  environment: LudoEnvironment,
  matchId: string,
): string {
  return `${ludoMatchViewCollectionPath(appId, environment)}/${matchId}/access`;
}

/**
 * The collection of cleanup markers of one environment:
 * `games/{appId}/environments/{environment}/matchViewCleanup`, one document per terminal match
 * (`{ match_id, delete_after }`). Written by `publish()` when a match reaches a terminal state;
 * `firestore-match-view-cleanup.ts` queries it by `delete_after` (a single-field range, served by
 * Firestore's automatic index, so no composite index has to be deployed) and removes the match
 * document, its `access/*` documents and the marker once the grace period is over. Like every
 * path not named in `firestore.rules` it is denied to clients.
 */
export function ludoMatchViewCleanupCollectionPath(
  appId: string,
  environment: LudoEnvironment,
): string {
  return `games/${appId}/environments/${environment}/matchViewCleanup`;
}

/**
 * How long a terminal match's Firestore mirror (and its access documents) stays readable.
 *
 * Why a grace period rather than deleting at once: the clients' listener must still be able to
 * read the final snapshot (the result screen is drawn from it), and deleting an access document
 * revokes the read immediately. After the grace period a client that needs the result falls back
 * to `GET .../matches/{matchId}/state`, which is the ground truth anyway.
 */
export const LUDO_TERMINAL_VIEW_GRACE_MS = 15 * 60 * 1000;

/**
 * The Firebase UIDs of the human seats, deduplicated: the players who get an access document.
 *
 * A seat `subject` is the API access token's `sub`, which `routes/auth-tokens.ts` sets to the
 * verified Firebase ID token's `uid` (on both `/auth/exchange` and `/auth/refresh`), and the
 * Ludo session route copies that `sub` into the game token unchanged. So it equals the
 * client's Firebase `request.auth.uid`. Bot-filled seats use a synthetic `bot:<uuid>` subject
 * (`matchmaking-service.ts`) and are excluded, as are the empty subjects of unfilled seats.
 * Bots therefore leave no trace in the access collection either.
 */
export function ludoMatchPlayerSubjects(view: LudoMatchView): string[] {
  const subjects = new Set<string>();
  for (const player of view.matchState.players) {
    if (player.subject.length === 0 || isServerBotSubject(player.subject)) continue;
    subjects.add(player.subject);
  }
  return Array.from(subjects);
}

/** Bounds the in-process memory of access documents already written. */
const MAX_REMEMBERED_GRANTS = 10_000;

export class FirestoreMatchViewPublisher implements MatchViewPublisher {
  private readonly explicitClient: FirestoreLikeClient | undefined;
  private readonly granted = new Set<string>();

  constructor(
    client?: FirestoreLikeClient,
    private readonly now: () => number = Date.now,
  ) {
    this.explicitClient = client;
  }

  /**
   * Resolves the Firestore client on first use rather than at construction
   * time: `resolveMatchViewPublisher()` only constructs this class once
   * `hasFirebaseAdminConfig()` has confirmed the env vars are present, but
   * the Admin SDK itself (credential parsing, app init) still only runs
   * the first time a match is actually published — not merely resolved —
   * so a process that never plays an online match never touches Firebase.
   */
  private client(): FirestoreLikeClient {
    return this.explicitClient ?? (getFirestore() as unknown as FirestoreLikeClient);
  }

  /**
   * Writes the access document of every human seat that does not have one yet. An access
   * document is only ever added (a seat never leaves a match's roster), so one written once
   * stays valid; remembering it avoids re-writing it on every publish.
   */
  private async grantAccess(
    appId: string,
    environment: LudoEnvironment,
    matchId: string,
    view: LudoMatchView,
  ): Promise<void> {
    const client = this.client();
    const collection = ludoMatchAccessCollectionPath(appId, environment, matchId);
    const pending = ludoMatchPlayerSubjects(view).filter(
      (uid) => !this.granted.has(`${collection}/${uid}`),
    );
    await Promise.all(
      pending.map(async (uid) => {
        await client.collection(collection).doc(uid).set({ match_id: matchId });
        if (this.granted.size >= MAX_REMEMBERED_GRANTS) this.granted.clear();
        this.granted.add(`${collection}/${uid}`);
      }),
    );
  }

  async publish(
    appId: string,
    environment: LudoEnvironment,
    matchId: string,
    view: LudoMatchView,
  ): Promise<void> {
    // Access first: a player who can see the match document can already read it.
    await this.grantAccess(appId, environment, matchId, view);
    // A terminal match schedules its own cleanup (access documents are otherwise never removed).
    // Before the match document, so a failed marker write is reported while the previous
    // (non-terminal) snapshot is still the one in Firestore.
    if (!isLiveLudoMatchStatus(view.matchState.status)) {
      await this.client()
        .collection(ludoMatchViewCleanupCollectionPath(appId, environment))
        .doc(matchId)
        .set({
          match_id: matchId,
          delete_after: new Date(this.now() + LUDO_TERMINAL_VIEW_GRACE_MS).toISOString(),
        });
    }
    await this.client()
      .collection(ludoMatchViewCollectionPath(appId, environment))
      .doc(matchId)
      .set(matchViewToWire(view, null));
  }
}
