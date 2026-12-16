import { createRpsBot } from "./bot";
import { apply, initialState, isLegal, outcome, type RpsCore, step, view } from "./state";

export { createRpsBot, RPS_BOT_LEVELS, type RpsBotLevel } from "./bot";
export {
  BEAT_TICKS,
  BEATS,
  BEATS_PER_THROW,
  counterOf,
  isPick,
  judge,
  PICK_TICKS,
  PICKS,
  type Pick,
  REVEAL_TICKS,
  type RpsAction,
  type ThrowResult,
} from "./rules";
export type { PastThrow, RpsCore, RpsPhase, RpsState, RpsView } from "./state";

/** A fresh core with its own bot, so two seats (or two tests) never share a rival memory. */
export const createRpsCore = (): RpsCore => ({
  id: "37-rock-paper-scissors",
  kind: "realtime",
  match: { pointsToWin: 3, maxRounds: 5 },
  bot: createRpsBot(),
  init: () => initialState(),
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal,
  apply: (state, seat, action) => apply(state, seat, action),
  step: (state) => step(state),
  outcome,
  view,
});

export const core = createRpsCore();

export const meta = {
  id: 37,
  slug: "rock-paper-scissors",
  name: "Rock Paper Scissors",
  arch: "RT",
  minTouchPoints: 2,
  hasBot: true,
} as const;
