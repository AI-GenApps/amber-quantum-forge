import type { GameCore } from "../../match/types";
import { bladeBot } from "./bot";
import { MATCH } from "./constants";
import { stepBlades } from "./flight";
import { apply, initBlades, isLegal, outcome } from "./rules";
import type { BladeAction, BladeState, BladeTossView } from "./types";
import { view } from "./view";

export * from "./bot";
export * from "./constants";
export { guardOf, stepBlades, tailOf } from "./flight";
export * from "./geometry";
export * from "./rules";
export * from "./types";
export { view } from "./view";

/** Catalog metadata for game 113. */
export const metadata = {
  id: 113,
  slug: "blade-toss",
  name: "Blade Toss",
  arch: "RP",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/**
 * Throw a blade across at the two targets in the rival's corners; while the blade is in hand
 * its cross-guard moves with the hand and parries the rival's throws. First to 5 points wins the
 * single round; a 120 s guard ends a stalled match.
 */
export const core: GameCore<BladeState, BladeAction, BladeTossView> = {
  id: "113-blade-toss",
  kind: "realtime",
  match: MATCH,
  bot: bladeBot,
  init: () => initBlades(),
  actor: (state) => (state.winner === null && !state.draw ? "both" : null),
  isLegal,
  apply: (state, seat, action) => apply(state, seat, action),
  step: (state) => stepBlades(state),
  outcome,
  score: (state) => state.points,
  view,
};

export const bladeTossCore = core;
export const bladeTossMetadata = metadata;
export default core;
