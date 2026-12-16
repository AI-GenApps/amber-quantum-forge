import type { GameCore } from "../../match/types";
import { createAirHockeyBot } from "./bot";
import { applyInput, createState, isLegal, outcome, stepState, view } from "./rules";
import type { HockeyAction, HockeyState, HockeyView } from "./types";

export { createAirHockeyBot } from "./bot";
export * from "./constants";
export { clampPaddle } from "./rules";
export * from "./types";

/** Air Hockey: drag your paddle in your half, first to 3 goals; every goal is a round. */
export const airHockeyCore: GameCore<HockeyState, HockeyAction, HockeyView> = {
  id: "73-air-hockey",
  kind: "realtime",
  match: { pointsToWin: 3, maxRounds: 5 },
  bot: createAirHockeyBot(),
  init: createState,
  actor: (state) => (state.scorer === null ? "both" : null),
  isLegal,
  apply: (state, seat, action) => applyInput(state, seat, action),
  step: stepState,
  outcome,
  view,
};

export const airHockeyMeta = {
  id: 73,
  slug: "air-hockey",
  name: "Air Hockey",
  arch: "RP",
  minTouchPoints: 2,
  hasBot: true,
} as const;

export const core = airHockeyCore;
export const meta = airHockeyMeta;
