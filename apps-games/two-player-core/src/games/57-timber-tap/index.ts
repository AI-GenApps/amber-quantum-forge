import type { GameCore } from "../../match/types";
import { createTimberBot } from "./bot";
import {
  applyChop,
  initTimber,
  isLegalChop,
  outcomeOf,
  scoreOf,
  stepTimber,
  viewOf,
} from "./rules";
import { generateTree } from "./tree";
import type { ChopAction, TimberState, TimberView } from "./types";

export { createTimberBot } from "./bot";
export { generateTree } from "./tree";
export * from "./types";

/** Catalog metadata for game 57. */
export const metadata = {
  id: 57,
  slug: "timber-tap",
  name: "Timber Tap",
  arch: "RT",
  minTouchPoints: 4,
  hasBot: true,
} as const;

/** Real-time chopping race on two identical trees: first to fell 25 segments, first to 3 rounds. */
export const core: GameCore<TimberState, ChopAction, TimberView> = {
  id: "57-timber-tap",
  kind: "realtime",
  match: {},
  bot: createTimberBot(),
  init: ({ rng }) => initTimber(generateTree(rng)),
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal: isLegalChop,
  apply: applyChop,
  step: (state) => stepTimber(state),
  outcome: outcomeOf,
  score: scoreOf,
  view: viewOf,
};

export const timberTapCore = core;
export const timberTapMetadata = metadata;
