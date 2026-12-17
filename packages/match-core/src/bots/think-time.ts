import { createRng } from "./prng";

/** Log-normal think-time model: `medianMs * exp(sigma * z)` clamped to `[minMs, maxMs]`. */
export interface ThinkProfile {
  medianMs: number;
  /** Log-space standard deviation; larger means a longer tail. */
  sigma: number;
  minMs: number;
  maxMs: number;
}

/** Ludo: median 1.4 s, range 0.6-3.5 s. */
export const LUDO_THINK_PROFILE: ThinkProfile = {
  medianMs: 1_400,
  sigma: 0.45,
  minMs: 600,
  maxMs: 3_500,
};

/** Chess floor: a bot never answers faster than 0.8 s. */
export const CHESS_MIN_THINK_MS = 800;

/** One standard-normal sample (Box-Muller) from a uniform source. */
function standardNormal(rng: () => number): number {
  const u = Math.max(rng(), Number.EPSILON);
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/**
 * Deterministic think time for one move. Pass a seed that includes the move
 * number (for example `${matchId}:${seat}:${moveNo}`) so each move differs
 * but a retried request reproduces the same delay.
 */
export function thinkTimeMs(seed: string, profile: ThinkProfile): number {
  if (profile.minMs > profile.maxMs) {
    throw new RangeError("thinkTimeMs: minMs must not exceed maxMs");
  }
  const rng = createRng(`think:${seed}`);
  const raw = profile.medianMs * Math.exp(profile.sigma * standardNormal(rng));
  return Math.round(Math.min(profile.maxMs, Math.max(profile.minMs, raw)));
}

export interface ChessThinkInput {
  /** The bot's remaining clock (ms). `null` for an untimed game. */
  remainingMs: number | null;
  /** Position complexity from 0 (trivial) to 1 (sharp). */
  complexity: number;
}

/**
 * Chess think profile scaled to the clock and the position. Quiet positions
 * answer in about a second; sharp ones take several. The median is at most 5%
 * of the remaining clock and the cap at most 20%, and nothing is below
 * `CHESS_MIN_THINK_MS` (0.8 s) while the clock is healthy. When the clock is
 * short the floor shrinks to a quarter of it, so the bot never burns its
 * whole clock on the floor and loses on time.
 */
export function chessThinkProfile(input: ChessThinkInput): ThinkProfile {
  const complexity = Math.min(1, Math.max(0, input.complexity));
  const base = 1_000 + complexity * 4_000;
  const cap = 4_000 + complexity * 8_000;
  const remaining = input.remainingMs;
  const median = remaining === null ? base : Math.min(base, remaining * 0.05);
  const max = remaining === null ? cap : Math.min(cap, remaining * 0.2);
  const minMs =
    remaining === null
      ? CHESS_MIN_THINK_MS
      : Math.min(CHESS_MIN_THINK_MS, Math.max(0, remaining) * 0.25);
  return {
    medianMs: Math.max(minMs, median),
    sigma: 0.5,
    minMs,
    maxMs: Math.max(minMs, max),
  };
}
