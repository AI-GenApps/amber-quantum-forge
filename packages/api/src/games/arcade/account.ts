import { type ChessIdentityRemover, removeChessIdentity } from "../chess/account";
import type { ArcadeStore } from "./store";

/** Removes everything the platform keeps for one identity; idempotent. Same helper as chess. */
export type ArcadeIdentityRemover = ChessIdentityRemover;

/** The chess helper: guests lose their Firebase user and platform rows, Apple/Google logins stay. */
export const removeArcadeIdentity: ArcadeIdentityRemover = removeChessIdentity;

/**
 * In-app account deletion (App Store guideline 5.1.1(v)). Deletes the player's arcade rows of one
 * game, or of every game when `gameId` is omitted. The sign-in identity is only removed once no
 * arcade data is left, so deleting one game never signs a guest out of another. Idempotent.
 * Throws when the identity removal fails after the data is gone, so the client can retry.
 */
export async function deleteArcadeAccount(args: {
  store: ArcadeStore;
  removeIdentity: ArcadeIdentityRemover;
  uid: string;
  gameId?: string;
}): Promise<void> {
  const { store, removeIdentity, uid, gameId } = args;
  await store.deletePlayerData(uid, gameId);
  if (!(await store.hasAnyData(uid))) await removeIdentity(uid);
}
