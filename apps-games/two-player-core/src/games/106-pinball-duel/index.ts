import type { GameCore } from "../../match/types";
import { createPinballBot } from "./bot";
import { applyInput, createState, isLegal, outcome, score, stepState, view } from "./rules";
import type { PinballAction, PinballState, PinballView } from "./types";

export { advanceBall, keepMoving } from "./ball";
export { createPinballBot } from "./bot";
export * from "./constants";
export { PINBALL_LEVELS } from "./plan";
export { ownFlipper, WALLS, worldFlipper } from "./table";
export * from "./types";

/**
 * Pinball Duel: a two-ended table with one ball; a drain at your end scores for the rival. First
 * to 5 drain points wins. One scoring match (an inner score), so `pointsToWin` is 1.
 */
export const pinballDuelCore: GameCore<PinballState, PinballAction, PinballView> = {
  id: "106-pinball-duel",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createPinballBot(),
  init: createState,
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal,
  apply: (state, seat, action) => applyInput(state, seat, action),
  step: stepState,
  outcome,
  score,
  view,
};

export const pinballDuelMeta = {
  id: 106,
  slug: "pinball-duel",
  name: "Pinball Duel",
  arch: "RP",
  minTouchPoints: 4,
  hasBot: true,
} as const;

export const core = pinballDuelCore;
export const meta = pinballDuelMeta;
