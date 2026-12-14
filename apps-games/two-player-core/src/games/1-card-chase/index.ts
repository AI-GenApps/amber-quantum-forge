import { CHASE_BOT_THINK_TICKS, createChaseBot } from "./bot";
import { totalProgress } from "./moves";
import { apply, initialState, isLegal, legalActions, outcome, view } from "./rules";
import type { ChaseCore } from "./state";

export * from "./board";
export {
  CHASE_BOT_THINK_TICKS,
  createChaseBot,
  EASY_LAUNCH_CHANCE,
  EASY_STRONG_CHANCE,
} from "./bot";
export {
  BACK_COPIES,
  buildDeck,
  type Card,
  cardKey,
  DECK_SIZE,
  distinctCards,
  EXTRA_DRAW_STEPS,
  LAUNCH_COPIES,
  LAUNCH_STEPS,
  STEP_COPIES,
  STEP_VALUES,
  SWAP_COPIES,
  sameCard,
  unseenCounts,
} from "./cards";
export {
  allHome,
  applyMove,
  distinctMoves,
  legalMoves,
  type MoveAction,
  type MoveResult,
  type Pawns,
  pawnOnSquare,
  targetOf,
  totalProgress,
} from "./moves";
export { initialState, movesOf } from "./rules";
export { bumpRisk, finishChance, isStrongMove, scoreAction, WEIGHTS } from "./scoring";
export type {
  ChaseAction,
  ChaseCore,
  ChasePhase,
  ChaseState,
  ChaseView,
  LastPlay,
} from "./state";
export { DRAW_CAP } from "./state";

/** Catalog metadata for game 1. */
export const meta = {
  id: 1,
  slug: "card-chase",
  name: "Card Chase",
  arch: "CD",
  minTouchPoints: 1,
  hasBot: true,
} as const;
export const metadata = meta;

export const createCardChaseCore = (): ChaseCore => ({
  id: "1-card-chase",
  kind: "turn",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createChaseBot(),
  botThinkTicks: CHASE_BOT_THINK_TICKS,
  init: ({ rng, firstSeat }) => initialState(rng, firstSeat),
  actor: (state) => (state.winner === null ? state.turn : null),
  isLegal,
  apply: (state, seat, action, { rng }) => apply(state, seat, action, rng),
  legalActions,
  outcome,
  score: (state) => ({
    p1: totalProgress(state.pawns, "p1"),
    p2: totalProgress(state.pawns, "p2"),
  }),
  view,
});

export const core = createCardChaseCore();
export const cardChaseCore = core;
