import type { GameCore } from "../../match/types";
import { createHoopBot } from "./bot";
import { applyFlap, initHoop, isLegalFlap, outcomeOf, scoreOf, stepHoop, viewOf } from "./rules";
import type { FlapAction, HoopState, HoopView } from "./types";

export { createHoopBot } from "./bot";
export * from "./types";

/** Catalog metadata for game 87. */
export const metadata = {
  id: 87,
  slug: "hoop-flap",
  name: "Hoop Flap",
  arch: "RT",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** Real-time flap race: drop the ball through your hoop, first to 10 baskets wins. One round. */
export const core: GameCore<HoopState, FlapAction, HoopView> = {
  id: "87-hoop-flap",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createHoopBot(),
  init: ({ rng }) => initHoop(rng),
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal: isLegalFlap,
  apply: applyFlap,
  step: (state) => stepHoop(state),
  outcome: outcomeOf,
  score: scoreOf,
  view: viewOf,
};

export const hoopFlapCore = core;
export const hoopFlapMetadata = metadata;
