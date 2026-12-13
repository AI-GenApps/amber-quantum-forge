import type { Color } from "@web-games/chess-core";

export type ScoreKind = "cp" | "mate";

/**
 * A UCI score. For `cp` the value is centipawns; for `mate` it is the number of
 * moves (not plies) to mate, positive when the side the score is for delivers mate.
 */
export interface Score {
  readonly kind: ScoreKind;
  readonly value: number;
}

/** Same slope the evaluation bar and win-rate charts use: 100 / (1 + exp(-k * cp)). */
export const WIN_PERCENT_SLOPE = 0.00368208;

const negate = (value: number): number => (value === 0 ? 0 : -value);

/**
 * UCI scores are from the point of view of the side to move. Black to move
 * (colour 1) flips the sign so every score reads from White's perspective.
 */
export const toWhite = (score: Score, sideToMove: Color): Score =>
  sideToMove === 0 ? score : { kind: score.kind, value: negate(score.value) };

/**
 * White's win chance in percent (0..100) for a White-perspective score. A forced
 * mate for White is 100 and for Black is 0; "mate 0" carries no sign once
 * normalised, so it reads as an even 50 and callers show terminal results themselves.
 */
export const winPercent = (score: Score): number => {
  if (score.kind === "mate") return score.value > 0 ? 100 : score.value < 0 ? 0 : 50;
  return 100 / (1 + Math.exp(-WIN_PERCENT_SLOPE * score.value));
};

/**
 * Label for a White-perspective score: "+1.4", "-0.8", "0.0" for centipawns
 * (one decimal, explicit sign), "M3" when White mates in 3 and "-M3" when Black
 * mates in 3. Checkmate on the board ("M0") is handled by the caller.
 */
export const formatScore = (score: Score): string => {
  if (score.kind === "mate") {
    return score.value < 0 ? `-M${Math.abs(score.value)}` : `M${score.value}`;
  }
  const tenths = Math.round(Math.abs(score.value) / 10);
  if (tenths === 0) return "0.0";
  return `${score.value < 0 ? "-" : "+"}${Math.floor(tenths / 10)}.${tenths % 10}`;
};
