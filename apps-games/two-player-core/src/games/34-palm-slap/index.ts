import type { GameCore } from "../../match/types";
import { createPalmBot } from "./bot";
import { stepPalm } from "./exchange";
import { applyTap, initPalm, isLegalTap, outcomeOf, scoreOf, viewOf } from "./rules";
import type { PalmAction, PalmState, PalmView } from "./types";

export { createPalmBot } from "./bot";
export * from "./types";

/** Catalog metadata for game 34. */
export const metadata = {
  id: 34,
  slug: "palm-slap",
  name: "Palm Slap",
  arch: "RT",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** Slap-or-dodge duel: one game of exchanges with swapping roles, first to 5 points. */
export const core: GameCore<PalmState, PalmAction, PalmView> = {
  id: "34-palm-slap",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createPalmBot(),
  init: ({ firstSeat }) => initPalm(firstSeat),
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal: isLegalTap,
  apply: (state, seat) => applyTap(state, seat),
  step: (state) => stepPalm(state),
  outcome: outcomeOf,
  score: scoreOf,
  view: viewOf,
};

export const palmSlapCore = core;
export const palmSlapMetadata = metadata;
