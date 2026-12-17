import { createSnapBot } from "./bot";
import { apply, initialState, isLegal, outcome, type SnapCore, step, view } from "./state";

export { createSnapBot, SEARCH_COST_TICKS, SNAP_BOT_LEVELS, type SnapBotLevel } from "./bot";
export { dealCard, MATCH_CHANCE } from "./deal";
export {
  CARD_SIZE,
  type Card,
  correctIndex,
  type Item,
  makeItem,
  type Relation,
  relation,
  SHAPES,
  type Shape,
  sameItem,
  TINTS,
  type Tint,
  TRAY_SIZE,
  type Tray,
} from "./items";
export {
  CARDS_TO_WIN,
  DROP_TICKS,
  LOCKOUT_TICKS,
  REVEAL_TICKS,
  type SnapAction,
  type SnapCore,
  type SnapPhase,
  type SnapState,
  type SnapView,
  WON_TICKS,
} from "./state";

/** A fresh core with its own bot, so two seats (or two tests) never share a reaction timer. */
export const createSnapCore = (): SnapCore => ({
  id: "4-shape-snap",
  kind: "realtime",
  match: { pointsToWin: 2, maxRounds: 3 },
  bot: createSnapBot(),
  init: ({ rng }) => initialState(rng),
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal,
  apply: (state, seat, action) => apply(state, seat, action),
  step: (state, { rng }) => step(state, rng),
  outcome,
  score: (state) => state.cards,
  view,
});

export const core = createSnapCore();

export const meta = {
  id: 4,
  slug: "shape-snap",
  name: "Shape Snap",
  arch: "RT",
  minTouchPoints: 2,
  hasBot: true,
} as const;
