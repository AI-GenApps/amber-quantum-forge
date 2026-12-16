import type { GameCore } from "../../match/types";
import { createIceBot } from "./bot";
import { applyAction, initIce, isLegalAction, outcomeOf, scoreOf, stepIce, viewOf } from "./rules";
import type { IceAction, IceState, IceView } from "./types";

export { createIceBot, ICE_BOT_LEVELS, type IceBotLevel, STICKS } from "./bot";
export * from "./constants";
export { reachableTiles, tileIndexAt, turnTiles } from "./floor";
export { stickVector } from "./rules";
export type { IceAction, IceState, IceView, Skater, SkaterView } from "./types";

/** Catalog metadata for game 63. */
export const metadata = {
  id: 63,
  slug: "cracking-ice",
  name: "Cracking Ice",
  arch: "RP",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** Last one standing on a floor of ice tiles that crack under every step; first to 3 rounds. */
export const core: GameCore<IceState, IceAction, IceView> = {
  id: "63-cracking-ice",
  kind: "realtime",
  match: {},
  bot: createIceBot(),
  init: initIce,
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal: isLegalAction,
  apply: (state, seat, action) => applyAction(state, seat, action),
  step: (state) => stepIce(state),
  outcome: outcomeOf,
  score: scoreOf,
  view: viewOf,
};

export const iceCore = core;
export const iceMetadata = metadata;
