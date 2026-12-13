import {
  dailyPosition,
  generatePosition,
  type ProgressiveState,
  progressivePosition,
  type TrainingPosition,
  type TrainingTier,
} from "@web-games/chess-core";
import type { TrainingMode } from "../app/routes";
import { qaSeed } from "./qaSeed";

/** One memorise, rebuild and score round. */
export interface Round {
  readonly mode: TrainingMode;
  readonly position: TrainingPosition;
  /** Progressive step (0-based) the round was dealt at. */
  readonly step: number | null;
  /** Normalised YYYYMMDD of a Daily round. */
  readonly date: string | null;
  /** Whether finishing it changes bests, steps or the Daily record. */
  readonly scored: boolean;
}

export const studyMs = (round: Round): number => round.position.studySeconds * 1000;

/** A fresh seed per round; a QA seed makes the sequence of rounds repeatable. */
const seedFor = (index: number, random: () => number = Math.random): number => {
  const fixed = qaSeed();
  return fixed === null ? Math.floor(random() * 0x1_0000_0000) : fixed + index;
};

export const classicRound = (tier: TrainingTier, index: number): Round => ({
  mode: "classic",
  position: generatePosition(tier, seedFor(index)),
  step: null,
  date: null,
  scored: true,
});

export const progressiveRound = (state: ProgressiveState, index: number): Round => ({
  mode: "progressive",
  position: progressivePosition(state, seedFor(index)),
  step: state.step,
  date: null,
  scored: true,
});

export const dailyRound = (date: string, scored: boolean): Round => ({
  mode: "daily",
  position: dailyPosition(date),
  step: null,
  date,
  scored,
});

/** The same position again, never scored a second time (except Classic bests, which only rise). */
export const retryOf = (round: Round): Round =>
  round.mode === "classic" ? round : { ...round, scored: false };
