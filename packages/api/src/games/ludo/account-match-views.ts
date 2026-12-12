/// Removes the Firestore mirror of a finished match, which would otherwise keep
/// a deleted player's uid for as long as the document exists.
import { getFirestore, hasFirebaseAdminConfig } from "../../firebase/admin";
import type { LudoEnvironment } from "./contracts";
import { LUDO_APP_ID } from "./contracts";
import { ludoMatchViewCollectionPath } from "./firestore-match-view-publisher";

export type LudoMatchViewEraser = (environment: LudoEnvironment, matchId: string) => Promise<void>;

export const noMatchViewEraser: LudoMatchViewEraser = async () => {};

/** No-op when Firebase is unconfigured: nothing was ever published then. */
export function resolveMatchViewEraser(): LudoMatchViewEraser {
  if (!hasFirebaseAdminConfig()) return noMatchViewEraser;
  return async (environment, matchId) => {
    await getFirestore()
      .collection(ludoMatchViewCollectionPath(LUDO_APP_ID, environment))
      .doc(matchId)
      .delete();
  };
}
