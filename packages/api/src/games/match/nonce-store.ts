import { db, lte, matchRequestNonces } from "@repo/db";
import { type NonceStore, REQUEST_MAX_SKEW_MS } from "@repo/match-core";

/**
 * Replay protection shared by every API instance. A claim is one statement: insert the nonce, or
 * take over a row whose entry already expired (an expired nonce is outside the skew window, so it
 * cannot be a replay). A live row makes the statement return nothing, which means "replay".
 * Expired rows are pruned by the prune cron; correctness does not depend on the prune.
 */
export class DrizzleNonceStore implements NonceStore {
  constructor(
    private readonly database: typeof db = db,
    private readonly ttlMs: number = REQUEST_MAX_SKEW_MS * 2,
  ) {}

  async claim(nonce: string, nowMs: number): Promise<boolean> {
    const now = new Date(nowMs);
    const expiresAt = new Date(nowMs + this.ttlMs);
    const claimed = await this.database
      .insert(matchRequestNonces)
      .values({ nonce, expiresAt })
      .onConflictDoUpdate({
        target: matchRequestNonces.nonce,
        set: { expiresAt },
        setWhere: lte(matchRequestNonces.expiresAt, now),
      })
      .returning({ nonce: matchRequestNonces.nonce });
    return claimed.length > 0;
  }
}
