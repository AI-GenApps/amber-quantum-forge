import type { GameCore } from "../../match/types";
import { createBeetleBot } from "./bot";
import { applyInput, initBeetles, isLegalInput, outcomeOf, stepBeetles } from "./rules";
import type { BeetleAction, BeetleState, BeetleView } from "./types";
import { viewOf } from "./view";

export { createBeetleBot } from "./bot";
export * from "./constants";
export * from "./types";

/** Catalog metadata for game 52. */
export const metadata = {
  id: 52,
  slug: "beetle-ball",
  name: "Beetle Ball",
  arch: "RP",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/**
 * Push the ball of mud into your own base while keeping clear of the corner mites. Every goal is
 * a round: first to 3 wins, at most 5 rounds. A round that runs out of its 40 s goes to the seat
 * whose base the ball is nearer to.
 */
export const core: GameCore<BeetleState, BeetleAction, BeetleView> = {
  id: "52-beetle-ball",
  kind: "realtime",
  match: { pointsToWin: 3, maxRounds: 5 },
  bot: createBeetleBot(),
  init: ({ rng, firstSeat }) => initBeetles(rng, firstSeat),
  actor: (state) => (state.result === null ? "both" : null),
  isLegal: isLegalInput,
  apply: (state, seat, action) => applyInput(state, seat, action),
  step: (state, { rng }) => stepBeetles(state, rng),
  outcome: outcomeOf,
  view: viewOf,
};

export const beetleBallCore = core;
export const beetleBallMetadata = metadata;
