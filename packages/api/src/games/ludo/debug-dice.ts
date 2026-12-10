/// DEBUG/STAGING-ONLY scripted dice (Ludo M2b E2E tooling).
///
/// An admin can queue die values for a match (`POST .../admin/matches/:id/dice`,
/// see `admin-routes.ts`); the next `roll_dice` commands of that match, from
/// any seat, consume them FIFO instead of drawing from the CSPRNG. The queue
/// lives in `LudoState.debugDice` so it is read and written inside the very
/// same store transaction as the roll that consumes it (Postgres:
/// `ludo_debug_dice`, one row per match).
///
/// Production safety, enforced three times over: the admin routes 404 for
/// `production`; `takeScriptedDie` below refuses to consume for `production`
/// even when a row exists in the working state; the Drizzle store never reads
/// or writes the table for `production`, and the table's own check constraint
/// rejects a `production` row.

import type { LudoEnvironment } from "./contracts";
import type { LudoDiceSource } from "./dice";
import type { LudoState } from "./store";

/** Max values accepted by one queue request. */
export const LUDO_DEBUG_DICE_MAX_VALUES_PER_REQUEST = 20;
/** Max values waiting in a match's queue at once (bounds the jsonb column). */
export const LUDO_DEBUG_DICE_MAX_QUEUE_LENGTH = 100;

/** Whether scripted dice may be consumed for `environment` at all. */
export function isScriptedDiceAllowed(environment: LudoEnvironment): boolean {
  return environment !== "production";
}

/** Returns the match's queued values (a copy), or `[]` when there are none. */
export function peekScriptedDice(
  state: LudoState,
  environment: LudoEnvironment,
  matchId: string,
): number[] {
  if (!isScriptedDiceAllowed(environment)) return [];
  const row = (state.debugDice ?? []).find(
    (r) => r.matchId === matchId && r.environment === environment,
  );
  return row ? [...row.values] : [];
}

/**
 * Appends `values` to the match's queue, creating the row when needed.
 * Returns the whole queue after the append. The caller validates `values`
 * (each an integer `1..6`) and the queue-length bound.
 */
export function enqueueScriptedDice(
  state: LudoState,
  environment: LudoEnvironment,
  matchId: string,
  values: readonly number[],
  nowIso: string,
): number[] {
  if (!isScriptedDiceAllowed(environment)) {
    throw new Error("Scripted dice are not available in production");
  }
  const rows = state.debugDice ?? [];
  state.debugDice = rows;
  const existing = rows.find((r) => r.matchId === matchId && r.environment === environment);
  if (existing) {
    existing.values = [...existing.values, ...values];
    existing.updatedAt = nowIso;
    return [...existing.values];
  }
  rows.push({ matchId, environment, values: [...values], updatedAt: nowIso });
  return [...values];
}

/**
 * Pops the next queued die for the match (FIFO), or `null` when the queue is
 * empty — or when `environment` is `production`, regardless of any row. An
 * emptied queue's row is removed so the table does not accumulate husks.
 */
export function takeScriptedDie(
  state: LudoState,
  environment: LudoEnvironment,
  matchId: string,
  nowIso: string,
): number | null {
  if (!isScriptedDiceAllowed(environment)) return null;
  const rows = state.debugDice;
  if (!rows) return null;
  const index = rows.findIndex((r) => r.matchId === matchId && r.environment === environment);
  if (index === -1) return null;
  const row = rows[index];
  const next = row.values.shift();
  if (next === undefined) {
    rows.splice(index, 1);
    return null;
  }
  if (row.values.length === 0) rows.splice(index, 1);
  else row.updatedAt = nowIso;
  return next;
}

/**
 * A dice source for one `roll_dice` command: yields the match's next queued
 * value when there is one, otherwise defers to `fallback` (the normal CSPRNG
 * or test-injected source). Must be constructed inside the same
 * `store.transact()` operation as the roll so the pop commits atomically with
 * it (and is discarded with it if the command is rejected).
 */
export class ScriptedFirstDiceSource implements LudoDiceSource {
  constructor(
    private readonly state: LudoState,
    private readonly environment: LudoEnvironment,
    private readonly matchId: string,
    private readonly nowIso: string,
    private readonly fallback: LudoDiceSource,
  ) {}

  rollDie(): number {
    return (
      takeScriptedDie(this.state, this.environment, this.matchId, this.nowIso) ??
      this.fallback.rollDie()
    );
  }
}
