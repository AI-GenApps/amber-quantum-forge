import type { GameCore } from "../../match/types";
import { createRocketBot } from "./bot";
import {
  applyFire,
  initBarrage,
  isLegalFire,
  outcomeBarrage,
  scoreBarrage,
  stepBarrage,
  viewBarrage,
} from "./rules";
import type { BarrageState, BarrageView, FireAction } from "./types";

export * from "./bot";
export * from "./constants";
export * from "./flight";
export * from "./predict";
export * from "./rules";
export * from "./types";

/** Catalog metadata for game 49. */
export const metadata = {
  id: 49,
  slug: "rocket-barrage",
  name: "Rocket Barrage",
  arch: "AS",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/**
 * Both seats time a press to fire a rocket from a sliding launcher at the rival's launcher; first
 * to 10 hits wins. Real time and simultaneous: `actor` is "both" until the round is decided.
 */
export const core: GameCore<BarrageState, FireAction, BarrageView> = {
  id: "49-rocket-barrage",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createRocketBot(),
  init: ({ firstSeat, rng }) => initBarrage(firstSeat, rng),
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal: isLegalFire,
  apply: (state, seat) => applyFire(state, seat),
  step: (state, context) => stepBarrage(state, context.rng),
  legalActions: (state, seat) =>
    isLegalFire(state, seat, { type: "fire" }) ? [{ type: "fire" }] : [],
  outcome: outcomeBarrage,
  score: scoreBarrage,
  view: viewBarrage,
};

export const rocketBarrageCore = core;
export const rocketBarrageMetadata = metadata;
