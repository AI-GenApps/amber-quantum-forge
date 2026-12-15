import type { GameCore } from "../../match/types";
import { createFrogBot } from "./bot";
import { applyInput, initFrogs, isLegalInput, outcomeOf, scoreOf, stepFrogs } from "./rules";
import type { FrogAction, FrogFliesView, FrogState } from "./types";
import { viewOf } from "./view";

export { createFrogBot } from "./bot";
export * from "./constants";
export * from "./types";

/** Catalog metadata for game 51. */
export const metadata = {
  id: 51,
  slug: "frog-flies",
  name: "Frog Flies",
  arch: "RP",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/**
 * Two frogs slide along opposite edges and shoot their tongues across the meadow: catch the fly to
 * score, miss and the rival scores, hit the rival frog to score and stun it. First to 10 points wins
 * the match (one scoring round).
 */
export const core: GameCore<FrogState, FrogAction, FrogFliesView> = {
  id: "51-frog-flies",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createFrogBot(),
  init: ({ rng, firstSeat }) => initFrogs(rng, firstSeat),
  actor: (state) => (state.result === null ? "both" : null),
  isLegal: isLegalInput,
  apply: (state, seat, action) => applyInput(state, seat, action),
  step: (state, { rng }) => stepFrogs(state, rng),
  outcome: outcomeOf,
  score: scoreOf,
  view: viewOf,
};

export const frogFliesCore = core;
export const frogFliesMetadata = metadata;
