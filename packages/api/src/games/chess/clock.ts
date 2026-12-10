import { FIRST_MOVE_WINDOW_MS, LAG_CREDIT_CAP_MS } from "./contracts";

/// Pure clock arithmetic. The clock is stopped until both sides have moved
/// (`ply < 2`), then the side to move burns `now - turnStartedAt`. A move adds
/// the increment after the elapsed time is charged (FIDE: also the first
/// move of each side), and a side flags when its remaining time is `<= 0`.

export interface ClockState {
  baseSeconds: number;
  incrementSeconds: number;
  ply: number;
  /** Remaining ms of the side to move at `turnStartedAt`. */
  mover: number;
  turnStartedAt: number;
}

export const isTimed = (baseSeconds: number): boolean => baseSeconds > 0;
export const clockRunning = (baseSeconds: number, ply: number): boolean =>
  isTimed(baseSeconds) && ply >= 2;

/** Ms charged for a move that took `elapsedMs` on the server and `thinkMs` on the client. */
export const chargedMs = (elapsedMs: number, thinkMs: number | undefined): number => {
  const elapsed = Math.max(0, elapsedMs);
  if (thinkMs === undefined || !Number.isFinite(thinkMs) || thinkMs < 0) return elapsed;
  const credit = Math.min(Math.max(0, elapsed - thinkMs), LAG_CREDIT_CAP_MS);
  return elapsed - credit;
};

/** Remaining ms of the side to move right now, ignoring any lag credit (lazy timeout / sweep). */
export const remainingNow = (state: ClockState, now: number): number =>
  clockRunning(state.baseSeconds, state.ply)
    ? state.mover - (now - state.turnStartedAt)
    : state.mover;

export interface MoveClock {
  flagged: boolean;
  /** Remaining ms of the mover after the move (increment included) when not flagged. */
  remainingMs: number;
}

/** Clock outcome of a move submitted at `now` by the side to move. */
export const applyMoveClock = (state: ClockState, now: number, thinkMs?: number): MoveClock => {
  if (!isTimed(state.baseSeconds)) return { flagged: false, remainingMs: 0 };
  if (!clockRunning(state.baseSeconds, state.ply)) {
    return { flagged: false, remainingMs: state.mover + state.incrementSeconds * 1000 };
  }
  const left = state.mover - chargedMs(now - state.turnStartedAt, thinkMs);
  if (left <= 0) return { flagged: true, remainingMs: 0 };
  return { flagged: false, remainingMs: left + state.incrementSeconds * 1000 };
};

/** Absolute instant (ms) the side to move loses on time or, before both moved, the first-move window closes. */
export const deadlineFor = (
  baseSeconds: number,
  ply: number,
  moverMs: number,
  turnStartedAt: number,
): number | null => {
  if (ply < 2) return turnStartedAt + FIRST_MOVE_WINDOW_MS;
  if (!isTimed(baseSeconds)) return null;
  return turnStartedAt + moverMs;
};
