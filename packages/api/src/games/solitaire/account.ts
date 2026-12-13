/// Account helpers for Solitaire. The account kind and the platform half of in-app account
/// deletion (App Store guideline 5.1.1(v)) are the same as for chess: a guest's `auth`/`users`
/// rows and Firebase user go, an Apple or Google login shared with the other W3 Dev games stays.
import {
  type ChessIdentityRemover,
  removeChessIdentity,
  accountKindFor as sharedAccountKindFor,
} from "../chess/account";
import type { SolitaireAccountKind } from "./contracts";

export const accountKindFor = (
  uid: string,
  provider: string | null | undefined,
): SolitaireAccountKind => sharedAccountKindFor(uid, provider);

/** Removes everything the platform keeps for one identity; idempotent. */
export type SolitaireIdentityRemover = ChessIdentityRemover;

export const removeSolitaireIdentity: SolitaireIdentityRemover = removeChessIdentity;
