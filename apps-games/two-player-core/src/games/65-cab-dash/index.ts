import type { GameCore } from "../../match/types";
import { createCabBot } from "./bot";
import { applyInput, initRace, isLegal, outcomeOf, scoreOf, stepRace, viewOf } from "./rules";
import type { CabAction, CabState, CabView } from "./types";

export { createCabBot } from "./bot";
export * from "./constants";
export * from "./types";

/** Catalog metadata for game 65. */
export const metadata = {
  id: 65,
  slug: "cab-dash",
  name: "Cab Dash",
  arch: "RP",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** Swipe lanes and jumps through parked traffic on your own road; first to the finish, first to 2 races. */
export const core: GameCore<CabState, CabAction, CabView> = {
  id: "65-cab-dash",
  kind: "realtime",
  match: { pointsToWin: 2, maxRounds: 3 },
  bot: createCabBot(),
  init: initRace,
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal,
  apply: (state, seat, action) => applyInput(state, seat, action),
  step: stepRace,
  outcome: outcomeOf,
  score: scoreOf,
  view: viewOf,
};

export const cabDashCore = core;
export const cabDashMetadata = metadata;
