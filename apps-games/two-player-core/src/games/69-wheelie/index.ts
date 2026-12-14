import type { GameCore } from "../../match/types";
import { createWheelieBot } from "./bot";
import {
  applyHold,
  initWheelie,
  isLegalHold,
  outcomeOf,
  scoreOf,
  stepWheelie,
  viewOf,
} from "./rules";
import type { WheelieAction, WheelieState, WheelieView } from "./types";

export { createWheelieBot, WHEELIE_BOT_LEVELS } from "./bot";
export * from "./constants";
export type {
  Bike,
  BikePhase,
  BikeView,
  HoldAction,
  WheelieAction,
  WheelieState,
  WheelieView,
} from "./types";

/** Catalog metadata for game 69. */
export const metadata = {
  id: 69,
  slug: "wheelie",
  name: "Wheelie",
  arch: "RT",
  minTouchPoints: 4,
  hasBot: true,
} as const;

/** Balance contest: keep the front wheel up the longest; best of 3 runs. */
export const core: GameCore<WheelieState, WheelieAction, WheelieView> = {
  id: "69-wheelie",
  kind: "realtime",
  match: { pointsToWin: 2, maxRounds: 3 },
  bot: createWheelieBot(),
  init: initWheelie,
  actor: (state) => (state.over ? null : "both"),
  isLegal: isLegalHold,
  apply: (state, seat, action) => applyHold(state, seat, action),
  step: (state, { rng }) => stepWheelie(state, rng),
  outcome: outcomeOf,
  score: scoreOf,
  view: viewOf,
};

export const wheelieCore = core;
export const wheelieMetadata = metadata;
