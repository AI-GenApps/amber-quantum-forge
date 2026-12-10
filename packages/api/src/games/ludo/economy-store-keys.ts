import type { LudoCurrency } from "./economy-config";

export function balanceKey(subject: string, currency: LudoCurrency): string {
  return `${subject}\u0000${currency}`;
}

export function inventoryKey(subject: string, itemId: string): string {
  return `${subject}\u0000${itemId}`;
}

export function adClaimKey(subject: string, adTransactionId: string): string {
  return `${subject}\u0000${adTransactionId}`;
}

export function xpClaimKey(subject: string, claimId: string): string {
  return `${subject}\u0000${claimId}`;
}

export function idempotencyKeyLookup(subject: string, idempotencyKey: string): string {
  return `${subject}\u0000${idempotencyKey}`;
}

export function freePlayWinKey(subject: string, matchId: string): string {
  return `${subject}\u0000${matchId}`;
}

/**
 * Separator for keys that are sent to PostgreSQL as a text parameter (the
 * `pg_advisory_xact_lock(hashtext(...))` lock keys). The in-memory map keys
 * above join with NUL (`\u0000`), which is fine inside JavaScript but which
 * PostgreSQL rejects in any `text` value ("invalid byte sequence for encoding
 * UTF8: 0x00"). A NUL-joined lock key therefore made every wallet-locked
 * Drizzle economy write (free-play win reward, rewarded ads, purchases, XP
 * claims) throw, which `asLudoError` surfaced as an opaque 503
 * `ludo_unavailable` on the command/read that finished a match. The ASCII
 * unit separator is a valid UTF-8 character that cannot occur in a subject,
 * environment or date.
 */
export const PG_LOCK_KEY_SEPARATOR = "\u001f";

export function pgLockKey(...parts: readonly string[]): string {
  return parts.join(PG_LOCK_KEY_SEPARATOR);
}
