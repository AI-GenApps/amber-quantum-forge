export interface TurnClockPolicy {
  /** Time a player has to act on a normal turn (ms). */
  turnMs: number;
  /** Extra time on a match's very first turn, so players can notice the match started (ms). */
  firstTurnGraceMs: number;
}

/** Ludo today: 30 s turns, 15 s extra on the first one. */
export const LUDO_TURN_CLOCK: TurnClockPolicy = { turnMs: 30_000, firstTurnGraceMs: 15_000 };

/** Epoch-ms instant the turn that starts at `nowMs` times out. */
export function turnDeadline(policy: TurnClockPolicy, nowMs: number): number {
  return nowMs + policy.turnMs;
}

/** Deadline of a match's first turn: a normal turn plus the grace. */
export function firstTurnDeadline(policy: TurnClockPolicy, nowMs: number): number {
  return nowMs + policy.turnMs + policy.firstTurnGraceMs;
}

/** Whether `deadlineMs` has been reached. A missing deadline is never due. */
export function isDue(deadlineMs: number | null, nowMs: number): boolean {
  return deadlineMs !== null && nowMs >= deadlineMs;
}
