import type { GameCore } from "../../match/types";
import { createRallyBot } from "./bot";
import { applyInput, createState, isLegal, outcome, stepState, view } from "./rules";
import type { RallyAction, RallyState, RallyView } from "./types";

export { createRallyBot } from "./bot";
export * from "./constants";
export { arrivalAt } from "./flight";
export { clampPaddle } from "./rules";
export * from "./types";

/**
 * Brick Rally: slide the paddle, keep two balls in play and score when one gets past the rival.
 * One scoring match with an inner score: first to 5 points (a 150 s guard ends a stalled one).
 */
export const brickRallyCore: GameCore<RallyState, RallyAction, RallyView> = {
  id: "101-brick-rally",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createRallyBot(),
  init: createState,
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal,
  apply: (state, seat, action) => applyInput(state, seat, action),
  step: stepState,
  outcome,
  score: (state) => state.points,
  view,
};

export const brickRallyMeta = {
  id: 101,
  slug: "brick-rally",
  name: "Brick Rally",
  arch: "RP",
  minTouchPoints: 2,
  hasBot: true,
} as const;

export const core = brickRallyCore;
export const meta = brickRallyMeta;
