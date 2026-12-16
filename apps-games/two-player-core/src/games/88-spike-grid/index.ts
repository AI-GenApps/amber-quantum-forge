import type { GameCore } from "../../match/types";
import { createSpikeBot } from "./bot";
import {
  applyHop,
  createState,
  isLegal,
  legalActions,
  outcome,
  scoreOf,
  stepState,
  viewOf,
} from "./rules";
import type { HopAction, SpikeState, SpikeView } from "./types";

export { createSpikeBot } from "./bot";
export * from "./constants";
export * from "./types";

/** Catalog metadata for game 88. */
export const metadata = {
  id: 88,
  slug: "spike-grid",
  name: "Spike Grid",
  arch: "RP",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** Spike Grid: swipe between tiles to dodge spike bars; stones shield the tiles behind them. */
export const core: GameCore<SpikeState, HopAction, SpikeView> = {
  id: "88-spike-grid",
  kind: "realtime",
  match: {},
  bot: createSpikeBot(),
  init: createState,
  actor: (state) => (outcome(state) === null ? "both" : null),
  isLegal,
  apply: (state, seat, action) => applyHop(state, seat, action),
  step: stepState,
  legalActions,
  outcome,
  score: scoreOf,
  view: viewOf,
};

export const spikeGridCore = core;
export const spikeGridMetadata = metadata;
export const meta = metadata;
