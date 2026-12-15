import type { GameCore } from "../../match/types";
import { createSpinnerBot } from "./bot";
import {
  applyInput,
  initSpinners,
  isLegal,
  outcomeOf,
  scoreOf,
  stepSpinners,
  viewOf,
} from "./rules";
import type { SpinnerAction, SpinnerState, SpinnerView } from "./types";

export { createSpinnerBot } from "./bot";
export * from "./constants";
export * from "./types";

/** Catalog metadata for game 29. */
export const metadata = {
  id: 29,
  slug: "spinner-bowl",
  name: "Spinner Bowl",
  arch: "RP",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** Steer a spinning top in a round bowl and bump the rival over the rim; first to 4 rounds. */
export const core: GameCore<SpinnerState, SpinnerAction, SpinnerView> = {
  id: "29-spinner-bowl",
  kind: "realtime",
  match: { pointsToWin: 4, maxRounds: 7 },
  bot: createSpinnerBot(),
  init: () => initSpinners(),
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal,
  apply: (state, seat, action) => applyInput(state, seat, action),
  step: (state) => stepSpinners(state),
  outcome: outcomeOf,
  score: scoreOf,
  view: viewOf,
};

export const spinnerBowlCore = core;
export const spinnerBowlMetadata = metadata;
