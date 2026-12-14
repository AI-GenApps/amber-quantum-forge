import type { GameCore } from "../../match/types";
import { BACKGAMMON_THINK_TICKS, backgammonBot, createBackgammonBot } from "./bot";
import { actor, apply, createState, isLegal, legalActions, outcome, score, view } from "./rules";
import type { BackgammonAction, BackgammonState, BackgammonView } from "./types";

export * from "./board";
export * from "./bot";
export { evaluate, shotsAt } from "./evaluate";
export * from "./rules";
export * from "./turns";
export * from "./types";

/** Catalog metadata for game 26. */
export const metadata = {
  id: 26,
  slug: "backgammon",
  name: "Backgammon",
  arch: "CD",
  minTouchPoints: 1,
  hasBot: true,
} as const;

/**
 * Standard two-player backgammon, one game per match: bar, hits, doubles and bearing off, with no
 * doubling cube and no gammon scoring. Public information only, so no pass-the-device cover.
 */
export const backgammonCore: GameCore<BackgammonState, BackgammonAction, BackgammonView> = {
  id: "26-backgammon",
  kind: "turn",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: backgammonBot,
  botThinkTicks: BACKGAMMON_THINK_TICKS,
  init: createState,
  actor,
  isLegal,
  apply,
  legalActions,
  outcome,
  score,
  view,
};

export const core = backgammonCore;
export const meta = metadata;
export { createBackgammonBot };
