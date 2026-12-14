import type { GameCore } from "../../match/types";
import { createGemBot } from "./bot";
import { apply, initGem, isLegal, outcome, step, view } from "./rules";
import type { GemAction, GemState, GemView } from "./types";

export { createGemBot, GEM_BOT_LEVELS, type GemBotLevel, TWITCH_DELAY_TICKS } from "./bot";
export {
  CUE_TIMEOUT_TICKS,
  FLICKER_QUIET_TICKS,
  FLICKER_TICKS,
  MAX_FLICKERS,
  planFlickers,
  WAIT_MAX_SECONDS,
  WAIT_MIN_SECONDS,
} from "./rules";
export type { GemAction, GemPhase, GemState, GemVerdict, GemView } from "./types";

/** Catalog metadata for game 47. */
export const metadata = {
  id: 47,
  slug: "gem-snatch",
  name: "Gem Snatch",
  arch: "RT",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** Fake-out grab race: the lid snaps open after a random wait, grab first; grabbing early loses. First to 5 round points. */
export const core: GameCore<GemState, GemAction, GemView> = {
  id: "47-gem-snatch",
  kind: "realtime",
  match: { pointsToWin: 5, maxRounds: 9, roundEndTicks: 72 },
  bot: createGemBot(),
  init: ({ rng }) => initGem(rng),
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal,
  apply: (state, seat, action) => apply(state, seat, action),
  step: (state, { rng }) => step(state, rng),
  outcome,
  score: (state) => state.grabs,
  view,
};

export const gemCore = core;
export const gemMetadata = metadata;
