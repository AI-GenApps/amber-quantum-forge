import type { GameCore } from "../../match/types";
import { tintBot } from "./bot";
import { apply, initialState, isLegal, legalActions, outcome, view } from "./rules";
import type { TintAction, TintState, TintView } from "./types";

export { COLORS, DECK, type Face, face, isAny, type Kind, worth } from "./deck";
export { DEALS, fits, HAND, LIMIT, lays, TARGET } from "./rules";
export * from "./types";

/** Catalog metadata for game 123. */
export const meta = {
  id: 123,
  slug: "tint-twist",
  name: "Tint Twist",
  arch: "CD",
  minTouchPoints: 1,
  hasBot: true,
} as const;

/**
 * Match colour or number and empty your hand. Several deals to 50 points live inside one core round,
 * so one phone, the bot and an online table all play the same match.
 */
export const core: GameCore<TintState, TintAction, TintView> = {
  id: "123-tint-twist",
  kind: "turn",
  match: { pointsToWin: 1, maxRounds: 1 },
  passDevice: true,
  bot: tintBot,
  botThinkTicks: { 1: 60, 2: 48, 3: 36 },
  init: initialState,
  actor: (state) => state.turn,
  isLegal,
  apply: (state, seat, action, { rng }) => apply(state, seat, action, rng),
  legalActions,
  outcome,
  score: (state) => state.scores,
  view,
};
