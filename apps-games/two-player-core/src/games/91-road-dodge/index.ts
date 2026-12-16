import type { GameCore } from "../../match/types";
import { createRoadBot } from "./bot";
import {
  applySteer,
  initRoad,
  isLegalSteer,
  legalSteers,
  outcomeOf,
  scoreOf,
  stepRoad,
  viewOf,
} from "./rules";
import type { RoadState, RoadView, SteerAction } from "./types";

export { createRoadBot } from "./bot";
export * from "./types";

/** Catalog metadata for game 91. */
export const metadata = {
  id: 91,
  slug: "road-dodge",
  name: "Road Dodge",
  arch: "RT",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** Real-time lane-switching survival duel: the car that outlasts the other wins; first to 3 rounds. */
export const core: GameCore<RoadState, SteerAction, RoadView> = {
  id: "91-road-dodge",
  kind: "realtime",
  match: { pointsToWin: 3, maxRounds: 5 },
  bot: createRoadBot(),
  init: ({ rng }) => initRoad(rng),
  actor: (state) => (state.result === null ? "both" : null),
  isLegal: isLegalSteer,
  apply: (state, seat, action) => applySteer(state, seat, action),
  step: (state) => stepRoad(state),
  legalActions: legalSteers,
  outcome: outcomeOf,
  score: scoreOf,
  view: viewOf,
};

export const roadDodgeCore = core;
export const roadDodgeMetadata = metadata;
