/// The placeholder that replaces a player's uid on records other players
/// still see after that player deletes their account.
import { randomUUID } from "node:crypto";

/** Never the `bot:` prefix: a deleted human's seat is not a server bot. */
export const LUDO_DELETED_SUBJECT_PREFIX = "deleted:";

export function newDeletedLudoSubject(): string {
  return `${LUDO_DELETED_SUBJECT_PREFIX}${randomUUID()}`;
}

/** A seat whose owner deleted their account: it has no wallet to pay. */
export function isDeletedLudoSubject(subject: string | null | undefined): boolean {
  return subject?.startsWith(LUDO_DELETED_SUBJECT_PREFIX) === true;
}
