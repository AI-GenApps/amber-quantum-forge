import type { GameCore } from "../../match/types";
import { createSpotBot } from "./bot";
import { ZONES } from "./constants";
import {
  applyLock,
  initSpot,
  isLegalLock,
  outcomeOf,
  roleOf,
  scoreOf,
  stepSpot,
  viewOf,
} from "./rules";
import type { SpotAction, SpotState, SpotView } from "./types";

export { createSpotBot, THINK_TICKS } from "./bot";
export * from "./constants";
export { judge, kickerOf, mirrorZone, roleOf } from "./rules";
export type {
  KickRecord,
  KickResult,
  SpotAction,
  SpotPhase,
  SpotState,
  SpotView,
  Zone,
} from "./types";

/** Catalog metadata for game 38. */
export const metadata = {
  id: 38,
  slug: "spot-kicks",
  name: "Spot Kicks",
  arch: "AS",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/**
 * Penalty shoot-out with a blind simultaneous choice: the kicker picks a zone while the keeper
 * picks a dive, neither sees the other until both lock, and the roles swap every kick. First to
 * 5 goals under the pair rule wins the single round.
 */
export const core: GameCore<SpotState, SpotAction, SpotView> = {
  id: "38-spot-kicks",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createSpotBot(),
  init: ({ firstSeat }) => initSpot(firstSeat),
  actor: (state) => (state.winner === null && state.phase === "commit" ? "both" : null),
  isLegal: isLegalLock,
  apply: (state, _seat, action) => applyLock(state, action),
  step: (state) => stepSpot(state),
  legalActions: (state, seat) =>
    ZONES.map(
      (zone): SpotAction =>
        roleOf(state, seat) === "kicker" ? { type: "kick", zone } : { type: "dive", zone },
    ).filter((action) => isLegalLock(state, seat, action)),
  outcome: outcomeOf,
  score: scoreOf,
  view: viewOf,
};

export const spotKicksCore = core;
export const spotKicksMetadata = metadata;
