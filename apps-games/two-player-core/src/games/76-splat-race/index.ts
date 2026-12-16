import type { GameCore } from "../../match/types";
import { createSplatBot } from "./bot";
import {
  applyStick,
  initSplat,
  isLegalStick,
  outcomeOf,
  sharesOf,
  stepSplat,
  viewOf,
} from "./rules";
import type { SplatAction, SplatState, SplatView } from "./types";

export { createSplatBot } from "./bot";
export { boardVector } from "./rules";
export * from "./types";

/** Catalog metadata for game 76. */
export const metadata = {
  id: 76,
  slug: "splat-race",
  name: "Splat Race",
  arch: "RT",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** Real-time painting race: cover more of the board than the rival in 45 s, first to 2 rounds. */
export const core: GameCore<SplatState, SplatAction, SplatView> = {
  id: "76-splat-race",
  kind: "realtime",
  match: { pointsToWin: 2, maxRounds: 3 },
  bot: createSplatBot(),
  init: () => initSplat(),
  actor: (state) => (state.done ? null : "both"),
  isLegal: isLegalStick,
  apply: (state, seat, action) => applyStick(state, seat, action),
  step: (state) => stepSplat(state),
  outcome: outcomeOf,
  score: sharesOf,
  view: viewOf,
};

export const splatRaceCore = core;
export const splatRaceMetadata = metadata;
