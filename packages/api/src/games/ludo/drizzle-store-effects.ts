/// Writes a Ludo transaction's side effects (`side-effects.ts`) inside that same transaction:
/// deadline rows through the match service scheduler, lifecycle telemetry through its
/// telemetry port. Both are accelerators and bookkeeping, never part of the game's truth, so
/// each write runs in its own savepoint and a failure (for example migration 0018 not applied
/// yet) is logged and rolled back alone, never failing the command that caused it.
import type { db } from "@repo/db";
import type { MatchScheduler, MatchTelemetry } from "@repo/match-core";
import { DrizzleMatchScheduler } from "../match/drizzle-scheduler";
import { DrizzleMatchTelemetry } from "../match/drizzle-telemetry";
import type { MatchExecutor } from "../match/types";
import type { LudoOutbox } from "./store";

type LudoDrizzleTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export interface LudoSideEffectPorts {
  scheduler: MatchScheduler<MatchExecutor>;
  telemetry: MatchTelemetry<MatchExecutor>;
}

export function defaultSideEffectPorts(): LudoSideEffectPorts {
  return { scheduler: new DrizzleMatchScheduler(), telemetry: new DrizzleMatchTelemetry() };
}

function logFailure(what: string, error: unknown): void {
  console.error(
    JSON.stringify({
      event: "ludo_match_service_write_failed",
      what,
      name: error instanceof Error ? error.name : typeof error,
      message: (error instanceof Error ? error.message : String(error)).slice(0, 500),
    }),
  );
}

export async function flushSideEffects(
  transaction: LudoDrizzleTransaction,
  effects: LudoOutbox,
  ports: LudoSideEffectPorts,
): Promise<void> {
  for (const op of effects.deadlines) {
    try {
      await transaction.transaction(async (savepoint) => {
        if (op.op === "upsert") await ports.scheduler.upsert(savepoint, op.ref);
        else await ports.scheduler.clear(savepoint, op.key);
      });
    } catch (error) {
      logFailure("deadline", error);
    }
  }
  // The telemetry adapter opens its own savepoint and swallows its own failures.
  for (const event of effects.telemetry) await ports.telemetry.record(transaction, event);
}
