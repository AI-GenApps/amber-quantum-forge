import type { DeadlineRef, MatchTelemetry } from "@repo/match-core";
import type { AdvanceRegistry } from "./advance-registry";
import type { DeadlineStore } from "./deadline-store";

/** Rows overdue by less than this are left to the relay timer. */
export const SWEEP_OVERDUE_MS = 5_000;
/** Most rows one sweep invocation advances. */
export const SWEEP_BATCH_SIZE = 200;
/** How long a claimed row stays hidden while its handler runs; it is retried afterwards. */
const SWEEP_LEASE_MS = 30_000;
/** Stop claiming after this long so the invocation ends inside the function time limit. */
const SWEEP_BUDGET_MS = 40_000;

export interface SweepDependencies {
  registry: AdvanceRegistry;
  deadlines: DeadlineStore;
  telemetry: MatchTelemetry<never>;
  nowMs?: () => number;
}

export interface SweepResult {
  advanced: number;
  failed: number;
  /** Rows whose handler reported no change; they are retried when their lease ends. */
  unchanged: number;
  /** True when the batch limit or time budget stopped the sweep with rows possibly still due. */
  truncated: boolean;
}

/**
 * Advances deadlines the relay has not (the relay is down, or the row is overdue by more than
 * five seconds): the Vercel-cron fallback of the relay scheduler. Each row is claimed with a
 * lease in its own short transaction (`FOR UPDATE SKIP LOCKED`), then handed to its game's
 * idempotent advance handler. One failing row never stops the others.
 */
export async function sweepDeadlines(dependencies: SweepDependencies): Promise<SweepResult> {
  const { registry, deadlines, telemetry } = dependencies;
  const nowMs = dependencies.nowMs ?? Date.now;
  const startedAt = nowMs();
  const result: SweepResult = { advanced: 0, failed: 0, unchanged: 0, truncated: false };
  const gameIds = registry.gameIds();
  if (gameIds.length === 0) return result;

  for (let handled = 0; ; handled++) {
    if (handled >= SWEEP_BATCH_SIZE || nowMs() - startedAt >= SWEEP_BUDGET_MS) {
      result.truncated = true;
      return result;
    }
    const claim = await deadlines.claimOverdue({
      nowMs: nowMs(),
      overdueMs: SWEEP_OVERDUE_MS,
      leaseMs: SWEEP_LEASE_MS,
      gameIds,
    });
    if (!claim) return result;
    const handler = registry.get(claim.ref.gameId);
    if (!handler) continue;
    const ref: DeadlineRef = claim.ref;
    try {
      const now = nowMs();
      const outcome = await handler.advance(
        { gameId: ref.gameId, kind: ref.kind, id: ref.id, version: ref.version },
        new Date(now).toISOString(),
      );
      if (outcome.next === undefined) {
        // No new deadline: the lease stays, so the row is retried after SWEEP_LEASE_MS rather than
        // being claimed again straight away.
        result.unchanged += 1;
      } else {
        await deadlines.apply(ref, outcome.next, ref.version);
        result.advanced += 1;
      }
      await telemetry.record(null, {
        event: "cron_advance",
        gameId: ref.gameId,
        ...(ref.kind === "match" ? { matchId: ref.id } : {}),
        ...(ref.kind === "ticket" ? { ticketId: ref.id } : {}),
        subjectKind: outcome.subjectKind ?? "human",
        valueMs: Math.max(0, now - Date.parse(ref.dueAt)),
        meta: { kind: ref.kind },
      });
    } catch (error) {
      result.failed += 1;
      console.error(
        JSON.stringify({
          event: "match_sweep_advance_failed",
          gameId: ref.gameId,
          kind: ref.kind,
          name: error instanceof Error ? error.name : typeof error,
          message: (error instanceof Error ? error.message : String(error)).slice(0, 500),
        }),
      );
    }
  }
}
