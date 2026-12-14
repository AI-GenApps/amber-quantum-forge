import type { GameCore } from "../../match/types";
import { createSlashBot } from "./bot";
import { apply, initSlash, isLegal, outcome, step, view } from "./rules";
import type { SlashAction, SlashState, SlashView } from "./types";

export { createSlashBot, SLASH_BOT_LEVELS, type SlashBotLevel } from "./bot";
export {
  FRUIT_CHANCE,
  GAP_MAX_SECONDS,
  GAP_MIN_SECONDS,
  ICON_TICKS,
  LOCKOUT_TICKS,
  POINTS_TO_WIN,
  SLICED_TICKS,
} from "./rules";
export {
  DECOYS,
  type Decoy,
  FRUITS,
  type Fruit,
  type Icon,
  type SlashAction,
  type SlashPhase,
  type SlashState,
  type SlashView,
} from "./types";

/** Catalog metadata for game 110. */
export const metadata = {
  id: 110,
  slug: "fruit-slash",
  name: "Fruit Slash",
  arch: "RT",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** Spot-the-fruit reflex duel: slash when a fruit shows, a false tap costs a point; first to 10 wins. */
export const core: GameCore<SlashState, SlashAction, SlashView> = {
  id: "110-fruit-slash",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createSlashBot(),
  init: ({ rng }) => initSlash(rng),
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal,
  apply: (state, seat, action) => apply(state, seat, action),
  step: (state, { rng }) => step(state, rng),
  outcome,
  score: (state) => state.scores,
  view,
};

export const slashCore = core;
export const slashMetadata = metadata;
