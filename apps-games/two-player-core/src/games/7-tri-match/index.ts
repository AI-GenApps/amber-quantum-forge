import { createTriBot } from "./bot";
import { apply, initialState, isLegal, legalActions, outcome, step, view } from "./rules";
import type { TriCore } from "./state";

export {
  createTriBot,
  LAPSE_FACTOR,
  PICK_GAP_TICKS,
  TRI_BOT_LEVELS,
  type TriBotLevel,
} from "./bot";
export {
  type CardFeatures,
  type CardId,
  cardFrom,
  DECK_SIZE,
  FILLS,
  featuresOf,
  findTrios,
  hasTrio,
  isCardId,
  isTrio,
  SHAPES,
  TINTS,
} from "./cards";
export { canClaim, initialState } from "./rules";
export {
  CLAIM_TICKS,
  type Claim,
  FADE_TICKS,
  type Flash,
  MAX_TABLE,
  POINTS_TO_WIN,
  REOPEN_TICKS,
  START_CARDS,
  type TriAction,
  type TriCore,
  type TriState,
  type TriView,
} from "./state";

/** Catalog metadata for game 7. */
export const meta = {
  id: 7,
  slug: "tri-match",
  name: "Tri-Match",
  arch: "RT",
  minTouchPoints: 2,
  hasBot: true,
} as const;
export const metadata = meta;

/** A fresh core with its own bot, so two seats (or two tests) never share a timer. */
export const createTriMatchCore = (): TriCore => ({
  id: "7-tri-match",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createTriBot(),
  init: ({ rng }) => initialState(rng),
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal,
  apply: (state, seat, action) => apply(state, seat, action),
  step: (state) => step(state),
  legalActions,
  outcome,
  score: (state) => state.scores,
  view,
});

export const core = createTriMatchCore();
export const triMatchCore = core;
