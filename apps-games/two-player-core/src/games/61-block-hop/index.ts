import type { GameCore } from "../../match/types";
import { createHopBot } from "./bot";
import {
  applyDrop,
  initHop,
  isLegalDrop,
  legalDrops,
  outcomeOf,
  scoreOf,
  stepHop,
  viewOf,
} from "./rules";
import type { DropAction, HopState, HopView } from "./types";

export { createHopBot } from "./bot";
export * from "./types";

/** Catalog metadata for game 61. */
export const metadata = {
  id: 61,
  slug: "block-hop",
  name: "Block Hop",
  arch: "RT",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** Real-time stacking race: land blocks near the centre of your tower for more points; best of 3. */
export const core: GameCore<HopState, DropAction, HopView> = {
  id: "61-block-hop",
  kind: "realtime",
  match: { pointsToWin: 2, maxRounds: 3 },
  bot: createHopBot(),
  init: ({ rng }) => initHop(rng),
  actor: (state) => (state.result === null ? "both" : null),
  isLegal: isLegalDrop,
  apply: (state, seat, action) => applyDrop(state, seat, action),
  step: (state) => stepHop(state),
  legalActions: legalDrops,
  outcome: outcomeOf,
  score: scoreOf,
  view: viewOf,
};

export const blockHopCore = core;
export const blockHopMetadata = metadata;
