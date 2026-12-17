import { db, lt, matchRequestNonces, matchTelemetry } from "@repo/db";

/** Telemetry older than this is deleted by the prune cron. */
export const TELEMETRY_RETENTION_DAYS = 90;

/** Housekeeping the prune cron runs. */
export interface MatchMaintenance {
  /** Deletes telemetry rows created before `before`; resolves the number removed. */
  pruneTelemetry(before: Date): Promise<number>;
  /** Deletes request nonces that expired before `before`; resolves the number removed. */
  pruneNonces(before: Date): Promise<number>;
}

export class DrizzleMatchMaintenance implements MatchMaintenance {
  constructor(private readonly database: typeof db = db) {}

  async pruneTelemetry(before: Date): Promise<number> {
    const removed = await this.database
      .delete(matchTelemetry)
      .where(lt(matchTelemetry.createdAt, before))
      .returning({ id: matchTelemetry.id });
    return removed.length;
  }

  async pruneNonces(before: Date): Promise<number> {
    const removed = await this.database
      .delete(matchRequestNonces)
      .where(lt(matchRequestNonces.expiresAt, before))
      .returning({ nonce: matchRequestNonces.nonce });
    return removed.length;
  }
}
