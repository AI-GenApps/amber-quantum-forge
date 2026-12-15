import type { GameCore } from "../../match/types";
import { createIceBot } from "./bot";
import { applyInput, initIce, isLegal, outcomeOf, scoreOf, stepIce, viewOf } from "./rules";
import type { IceAction, IceState, IceView } from "./types";

export { createIceBot } from "./bot";
export * from "./constants";
export * from "./types";

/** Catalog metadata for game 115. */
export const metadata = {
  id: 115,
  slug: "ice-waddle",
  name: "Ice Waddle",
  arch: "RP",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** Walk and slide on the ice, grab fish, keep out of the hole; first to 30 fish wins one match. */
export const core: GameCore<IceState, IceAction, IceView> = {
  id: "115-ice-waddle",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createIceBot(),
  init: initIce,
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal,
  apply: (state, seat, action) => applyInput(state, seat, action),
  step: stepIce,
  outcome: outcomeOf,
  score: scoreOf,
  view: viewOf,
};

export const iceWaddleCore = core;
export const iceWaddleMetadata = metadata;
