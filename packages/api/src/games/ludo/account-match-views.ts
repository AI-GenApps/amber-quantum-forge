/// Removes the Firestore mirror of a finished match, which would otherwise keep
/// a deleted player's uid for as long as the document exists, and the deleted
/// player's access document in matches that are still being played.
import { getFirestore, hasFirebaseAdminConfig } from "../../firebase/admin";
import type { LudoEnvironment } from "./contracts";
import { LUDO_APP_ID } from "./contracts";
import { deleteMatchViewTree, type FirestoreCleanupClient } from "./firestore-match-view-cleanup";
import { ludoMatchAccessCollectionPath } from "./firestore-match-view-publisher";

export type LudoMatchViewEraser = (environment: LudoEnvironment, matchId: string) => Promise<void>;

/** Removes one player's `access/{subject}` document from a match that is still live. */
export type LudoMatchAccessEraser = (
  environment: LudoEnvironment,
  matchId: string,
  subject: string,
) => Promise<void>;

export const noMatchViewEraser: LudoMatchViewEraser = async () => {};
export const noMatchAccessEraser: LudoMatchAccessEraser = async () => {};

function firestore(): FirestoreCleanupClient {
  return getFirestore() as unknown as FirestoreCleanupClient;
}

/**
 * Deletes the match document together with every access document of the match (including the
 * other players': a delete does not cascade, and those would outlive the match document).
 * No-op when Firebase is unconfigured: nothing was ever published then.
 */
export function resolveMatchViewEraser(): LudoMatchViewEraser {
  if (!hasFirebaseAdminConfig()) return noMatchViewEraser;
  return (environment, matchId) =>
    deleteMatchViewTree(firestore(), LUDO_APP_ID, environment, matchId);
}

export function resolveMatchAccessEraser(): LudoMatchAccessEraser {
  if (!hasFirebaseAdminConfig()) return noMatchAccessEraser;
  return async (environment, matchId, subject) => {
    await firestore()
      .collection(ludoMatchAccessCollectionPath(LUDO_APP_ID, environment, matchId))
      .doc(subject)
      .delete();
  };
}
