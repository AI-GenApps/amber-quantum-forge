import { createRng, shouldBlunder } from "@repo/match-core";

/// Rules of the reference game, a tiny two-seat "numbers race" used only to exercise the generic
/// match path in tests: players alternately add 1, 2 or 3 to a shared total, and whoever brings it
/// to the target or past it wins. Good bots leave the opponent a remainder divisible by four.

export const REFERENCE_GAME_ID = "reference";
export const TARGET_TOTAL = 10;
const MIN_STEP = 1;
const MAX_STEP = 3;
/** Chance a bot plays a random legal step instead of the best one. */
const REFERENCE_BOT_BLUNDER_RATE = 0.18;

export interface ReferenceState {
  total: number;
  target: number;
  /** Moves played so far (also feeds the bot's think-time seed). */
  moves: number;
  /** ISO instant the seat to move times out (or the bot moves). */
  turnDueAt: string;
}

export function isLegalStep(amount: unknown): amount is number {
  return (
    Number.isInteger(amount) && (amount as number) >= MIN_STEP && (amount as number) <= MAX_STEP
  );
}

export function applyStep(state: ReferenceState, amount: number): { total: number; won: boolean } {
  const total = state.total + amount;
  return { total, won: total >= state.target };
}

/** The bot's step: the winning one when it exists, otherwise 1, unless it blunders into a random one. */
export function chooseBotStep(state: ReferenceState, seed: string): number {
  const remaining = state.target - state.total;
  const best = remaining <= MAX_STEP ? remaining : remaining % 4 === 0 ? MIN_STEP : remaining % 4;
  if (!shouldBlunder(seed, REFERENCE_BOT_BLUNDER_RATE)) return best;
  const rng = createRng(`reference-blunder:${seed}`);
  return MIN_STEP + Math.floor(rng() * (MAX_STEP - MIN_STEP + 1));
}
