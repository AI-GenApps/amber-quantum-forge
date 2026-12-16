import { db, matchTelemetry } from "@repo/db";
import type { MatchTelemetry, MatchTelemetryEvent } from "@repo/match-core";
import type { MatchExecutor } from "./types";

/// Telemetry must never fail the command that produced it. Inside a caller's transaction a failed
/// INSERT would abort the whole transaction even if the JS error were caught, so the write runs
/// in a savepoint (nested transaction) that is rolled back on its own.

function toRow(event: MatchTelemetryEvent): typeof matchTelemetry.$inferInsert {
  return {
    gameId: event.gameId,
    event: event.event,
    matchId: event.matchId ?? null,
    ticketId: event.ticketId ?? null,
    subjectKind: event.subjectKind,
    valueMs: event.valueMs === undefined ? null : Math.round(event.valueMs),
    reason: event.event === "match_ended" ? event.reason : null,
    meta: event.meta ?? null,
  };
}

export function logTelemetryFailure(event: MatchTelemetryEvent, error: unknown): void {
  console.error(
    JSON.stringify({
      event: "match_telemetry_write_failed",
      gameId: event.gameId,
      telemetryEvent: event.event,
      name: error instanceof Error ? error.name : typeof error,
      message: (error instanceof Error ? error.message : String(error)).slice(0, 500),
    }),
  );
}

export class DrizzleMatchTelemetry implements MatchTelemetry<MatchExecutor> {
  constructor(private readonly database: typeof db = db) {}

  async record(tx: MatchExecutor | null, event: MatchTelemetryEvent): Promise<void> {
    try {
      const row = toRow(event);
      if (tx) {
        await tx.transaction(async (savepoint) => {
          await savepoint.insert(matchTelemetry).values(row);
        });
      } else {
        await this.database.insert(matchTelemetry).values(row);
      }
    } catch (error) {
      logTelemetryFailure(event, error);
    }
  }
}
