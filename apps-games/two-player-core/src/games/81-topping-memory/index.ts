import type { GameCore } from "../../match/types";
import { createToppingBot } from "./bot";
import { apply, initialState, isLegal, outcome, standing, step, view } from "./rules";
import type { ToppingAction, ToppingState, ToppingView } from "./types";

export {
  BOT_START_TICKS,
  createToppingBot,
  TOPPING_BOT_LEVELS,
  type ToppingBotLevel,
} from "./bot";
export {
  actionError,
  droppedAt,
  initialState,
  isLegal,
  makePattern,
  roundSettings,
  standing,
  view,
} from "./rules";
export * from "./types";

/** Catalog metadata for game 81. */
export const metadata = {
  id: 81,
  slug: "topping-memory",
  name: "Topping Memory",
  arch: "OT",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/**
 * Simultaneous memory race: a pattern of toppings drops onto both pizzas, then each seat rebuilds
 * it from its own tray and rings its bell. A right pizza beats a wrong one; two right pizzas go to
 * the seat that rang first; two wrong ones score nothing. First to 3 round wins, at most 5 rounds.
 */
export const core: GameCore<ToppingState, ToppingAction, ToppingView> = {
  id: "81-topping-memory",
  kind: "realtime",
  match: { pointsToWin: 3, maxRounds: 5, roundEndTicks: 96 },
  bot: createToppingBot(),
  // Both seats are "to act" through the demo too, so the bot is asked every step and can watch it;
  // `isLegal` only accepts taps in the build phase.
  actor: (state) => (state.phase === "over" ? null : "both"),
  isLegal,
  apply: (state, seat, action) => apply(state, seat, action),
  step: (state) => step(state),
  init: initialState,
  outcome,
  score: standing,
  view,
};

export const toppingMemoryCore = core;
export const toppingMemoryMetadata = metadata;
export const meta = metadata;
