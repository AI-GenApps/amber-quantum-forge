import type { GameCore } from "../../match/types";
import { createCrownBot } from "./bot";
import {
  applyInput,
  initCrown,
  isLegalInput,
  outcomeOf,
  scoreOf,
  stepCrown,
  viewOf,
} from "./rules";
import type { CrownAction, CrownState, CrownView } from "./types";

export { createCrownBot } from "./bot";
export * from "./constants";
export * from "./types";
export { isFairLayout } from "./yard";

/** Catalog metadata for game 53. */
export const metadata = {
  id: 53,
  slug: "crown-chase",
  name: "Crown Chase",
  arch: "RP",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** Hold the crown for 15 s while the rival tries to touch it off you; first to 2 rounds wins. */
export const core: GameCore<CrownState, CrownAction, CrownView> = {
  id: "53-crown-chase",
  kind: "realtime",
  match: { pointsToWin: 2, maxRounds: 3 },
  bot: createCrownBot(),
  init: ({ rng, firstSeat }) => initCrown(rng, firstSeat),
  actor: (state) => (state.result === null ? "both" : null),
  isLegal: isLegalInput,
  apply: (state, seat, action) => applyInput(state, seat, action),
  step: (state) => stepCrown(state),
  outcome: outcomeOf,
  score: scoreOf,
  view: viewOf,
};

export const crownChaseCore = core;
export const crownChaseMetadata = metadata;
