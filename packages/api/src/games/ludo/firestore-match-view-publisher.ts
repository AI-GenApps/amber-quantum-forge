/// Real `MatchViewPublisher` adapter (task 22): mirrors a `LudoMatchView`
/// into Firestore at `games/{appId}/environments/{environment}/matches/{matchId}`
/// — one document per match, overwritten on every publish (the document is a
/// fast-mirror read model; `GET /:environment/matches/:matchId/state` and
/// `LudoStore` remain the ground truth, so no history/versioning is kept
/// here). Reuses `packages/api/src/firebase/admin.ts`'s existing lazy Admin
/// SDK init and credential env vars rather than initializing a second
/// Firebase app.
import { randomBytes, randomInt } from "node:crypto";
import { getFirestore } from "../../firebase/admin";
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
 * The Firebase UIDs allowed to read a match document through the Firestore
 * rules (`request.auth.uid in resource.data.playerSubjects`): a flat,
 * deduplicated list of the human seats' `subject`s.
 *
 * A seat `subject` is the API access token's `sub`, which
 * `routes/auth-tokens.ts` sets to the verified Firebase ID token's `uid`
 * (on both `/auth/exchange` and `/auth/refresh`), and the Ludo session route
 * copies that `sub` into the game token unchanged. So it equals the client's
 * Firebase `request.auth.uid`. Bot-filled seats use a synthetic
 * `bot:<uuid>` subject (`matchmaking-service.ts`) and are excluded, as are
 * the empty subjects of unfilled seats.
 */
export function ludoMatchPlayerSubjects(view: LudoMatchView): string[] {
  const subjects = new Set<string>();
  for (const player of view.matchState.players) {
    if (player.subject.length === 0 || player.subject.startsWith("bot:")) continue;
    subjects.add(player.subject);
  }
  return Array.from(subjects);
}

/**
 * The list actually written to the document: the human seats' uids padded to one entry per
 * seat with random, unlinkable tokens, then shuffled. Its length is the seat count whether
 * or not a seat is a bot, and no position says which entry is a stand-in, so a reader cannot
 * tell from it whether another seat is a bot (`bot-policy.md`). The tokens match no uid and
 * change on every publish. The co-players' real uids are still visible here until Firestore
 * is retired; that open decision is recorded in `bot-policy.md`.
 */
export function ludoMatchPlayerAcl(view: LudoMatchView): string[] {
  const entries = ludoMatchPlayerSubjects(view);
  const seatCount = view.matchState.players.length;
  while (entries.length < seatCount) entries.push(`pad_${randomBytes(14).toString("hex")}`);
  for (let i = entries.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [entries[i], entries[j]] = [entries[j], entries[i]];
  }
  return entries;
}

export class FirestoreMatchViewPublisher implements MatchViewPublisher {
  private readonly explicitClient: FirestoreLikeClient | undefined;

  constructor(client?: FirestoreLikeClient) {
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

  async publish(
    appId: string,
    environment: LudoEnvironment,
    matchId: string,
    view: LudoMatchView,
  ): Promise<void> {
    await this.client()
      .collection(ludoMatchViewCollectionPath(appId, environment))
      .doc(matchId)
      .set({ ...matchViewToWire(view, null), playerSubjects: ludoMatchPlayerAcl(view) });
  }
}
