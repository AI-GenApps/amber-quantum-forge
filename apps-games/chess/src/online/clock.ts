import type { WireColor, WireMatch } from "./wire";

/**
 * The clocks as the server last reported them. The client never reads its own wall clock to
 * decide anything about time: it measures only how long ago (`receivedAt`, a local monotonic
 * reading) the server's numbers arrived and interpolates from there. A flag is whatever the
 * server says it is.
 */
export interface ServerClock {
  readonly timed: boolean;
  readonly whiteMs: number;
  readonly blackMs: number;
  readonly turn: WireColor;
  readonly running: boolean;
  /** How long the side to move had been thinking when the numbers were built. */
  readonly elapsedMs: number;
  /** Time left in the first-move window (clock not yet running), or until the flag. */
  readonly deadlineInMs: number | null;
  /** Local reading when the frame arrived. */
  readonly receivedAt: number;
}

export interface ClockInput {
  readonly whiteMs: number;
  readonly blackMs: number;
  readonly turn: WireColor;
  readonly running: boolean;
  /** Epoch ms on the server. */
  readonly turnStartedAt: number;
  readonly deadlineAt: number | null;
  readonly serverNow: number;
}

export const clockFromFrame = (
  input: ClockInput,
  timed: boolean,
  receivedAt: number,
): ServerClock => ({
  timed,
  whiteMs: input.whiteMs,
  blackMs: input.blackMs,
  turn: input.turn,
  running: input.running,
  elapsedMs: Math.max(0, input.serverNow - input.turnStartedAt),
  deadlineInMs: input.deadlineAt === null ? null : input.deadlineAt - input.serverNow,
  receivedAt,
});

export const clockFromMatch = (match: WireMatch, receivedAt: number): ServerClock =>
  clockFromFrame(
    {
      whiteMs: match.clock.whiteMs,
      blackMs: match.clock.blackMs,
      turn: match.turn,
      running: match.clock.running,
      turnStartedAt: Date.parse(match.clock.turnStartedAt),
      deadlineAt: match.clock.deadlineAt === null ? null : Date.parse(match.clock.deadlineAt),
      serverNow: Date.parse(match.clock.serverNow),
    },
    match.timeControl.baseSeconds > 0,
    receivedAt,
  );

/** Milliseconds left for `color` at local reading `now`; null when the game has no clock. */
export const remainingOf = (clock: ServerClock, color: WireColor, now: number): number | null => {
  if (!clock.timed) return null;
  const base = color === "white" ? clock.whiteMs : clock.blackMs;
  if (!clock.running || clock.turn !== color) return Math.max(0, base);
  return Math.max(0, base - clock.elapsedMs - Math.max(0, now - clock.receivedAt));
};

/** Milliseconds until the server's deadline (flag or first-move window), or null. */
export const deadlineLeft = (clock: ServerClock, now: number): number | null =>
  clock.deadlineInMs === null
    ? null
    : Math.max(0, clock.deadlineInMs - Math.max(0, now - clock.receivedAt));
