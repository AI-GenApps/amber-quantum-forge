import type { GameCore } from "../../match/types";
import { fleetHuntBot } from "./bot";
import { apply, initialState, isLegal, outcome, sunkCount, unfiredCells, view } from "./rules";
import type { FleetHuntAction, FleetHuntState, FleetHuntView } from "./types";

export { fleetHuntBot, probabilityMap } from "./bot";
export { type Knowledge, knowledgeOf } from "./knowledge";
export { chooseFleet, placementScore, touchingPairs } from "./placement";
export { actionError, initialState, isLegal, sunkCount, unfiredCells, view } from "./rules";
export { cleanFleet, fleetError, isValidFleet, randomFleet, shipCells, sunkShips } from "./ships";
export * from "./types";

/** Catalog metadata for game 96. */
export const metadata = {
  id: 96,
  slug: "fleet-hunt",
  name: "Fleet Hunt",
  arch: "GT",
  minTouchPoints: 1,
  hasBot: true,
} as const;

/**
 * Hidden-fleet guessing on two 8 by 8 grids: place a four-ship fleet in secret, then take turns
 * firing one shot at the rival's grid. First to sink all four ships wins; a round cannot be drawn.
 */
export const core: GameCore<FleetHuntState, FleetHuntAction, FleetHuntView> = {
  id: "96-fleet-hunt",
  kind: "turn",
  match: { pointsToWin: 1, maxRounds: 1 },
  passDevice: true,
  bot: fleetHuntBot,
  botThinkTicks: { 1: 42, 2: 54, 3: 66 },
  init: initialState,
  actor: (state) => (state.winner === null ? state.turn : null),
  isLegal,
  apply: (state, seat, action) => apply(state, seat, action),
  // Placement lists no actions (the number of fleets is huge); the bot asks `randomFleet` instead.
  legalActions: (state, seat) =>
    state.phase === "shooting" && state.winner === null && seat === state.turn
      ? unfiredCells(state, seat).map((cell): FleetHuntAction => ({ kind: "fire", cell }))
      : [],
  outcome,
  score: sunkCount,
  view,
};

export const fleetHuntCore = core;
export const fleetHuntMetadata = metadata;
export const meta = metadata;
