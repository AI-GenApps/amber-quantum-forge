import type { GameCore } from "../../match/types";
import { dominoesBot } from "./bot";
import { apply, initialState, isLegal, legalActions, outcome, view } from "./rules";
import type { DominoesAction, DominoesState, DominoesView } from "./types";

export { DEALS, extend, HAND, lays, openEnds, TARGET } from "./rules";
export { ends, isDouble, pips, TILES } from "./tiles";
export * from "./types";

/** Catalog metadata for game 122. */
export const meta = {
  id: 122,
  slug: "dominoes",
  name: "Dominoes",
  arch: "CD",
  minTouchPoints: 1,
  hasBot: true,
} as const;

/**
 * Block and draw dominoes for two with a double-six set. Several deals to 30 points live inside one
 * core round, so one phone, the bot and an online table all play the same match.
 */
export const core: GameCore<DominoesState, DominoesAction, DominoesView> = {
  id: "122-dominoes",
  kind: "turn",
  match: { pointsToWin: 1, maxRounds: 1 },
  passDevice: true,
  bot: dominoesBot,
  botThinkTicks: { 1: 54, 2: 42, 3: 30 },
  init: initialState,
  actor: (state) => state.turn,
  isLegal,
  apply: (state, seat, action, { rng }) => apply(state, seat, action, rng),
  legalActions,
  outcome,
  score: (state) => state.scores,
  view,
};
