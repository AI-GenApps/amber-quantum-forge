import { createSushiBot } from "./bot";
import { apply, initialState, isLegal, legalActions, outcome, step, view } from "./rules";
import type { SushiCore } from "./types";

export { chooseTarget, createSushiBot, SUSHI_BOT_LEVELS, type SushiBotLevel } from "./bot";
export {
  DISH_LIFE_TICKS,
  DISH_VALUES,
  FLASH_TICKS,
  MAX_DISHES,
  MISS_LOCKOUT_TICKS,
  POINTS_TO_WIN,
  RING_DEGREES_PER_STEP,
  SLOT_DEGREES,
  SLOTS,
} from "./config";
export { dishAngle, halfOf, stepsInHalf } from "./geometry";
export type {
  Dish,
  DishKind,
  DishView,
  Flash,
  SushiAction,
  SushiCore,
  SushiState,
  SushiView,
} from "./types";

/** Catalog metadata for game 42. */
export const metadata = {
  id: 42,
  slug: "sushi-snatch",
  name: "Sushi Snatch",
  arch: "RT",
  minTouchPoints: 2,
  hasBot: true,
} as const;

export const meta = metadata;

/** A fresh core with its own bot, so two seats (or two tests) never share a reaction timer. */
export const createSushiCore = (): SushiCore => ({
  id: "42-sushi-snatch",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createSushiBot(),
  init: ({ rng }) => initialState(rng),
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal,
  apply: (state, seat, action) => apply(state, seat, action),
  step: (state, { rng }) => step(state, rng),
  legalActions,
  outcome,
  score: (state) => state.scores,
  view,
});

export const core = createSushiCore();
