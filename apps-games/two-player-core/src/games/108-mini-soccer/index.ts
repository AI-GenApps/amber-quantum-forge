import type { GameCore } from "../../match/types";
import { createSoccerBot } from "./bot";
import { applyInput, createState, isLegal, outcome, score, stepState, view } from "./rules";
import type { SoccerAction, SoccerState, SoccerView } from "./types";

export { createSoccerBot } from "./bot";
export * from "./constants";
export { WALLS } from "./field";
export { SOCCER_LEVELS } from "./plan";
export { clampStick } from "./rules";
export * from "./types";

/**
 * Mini Soccer: one stick steers the field player, the keeper is automatic; most goals in 90 s
 * wins, then a golden goal. One scoring match (an inner score), so `pointsToWin` is 1.
 */
export const miniSoccerCore: GameCore<SoccerState, SoccerAction, SoccerView> = {
  id: "108-mini-soccer",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createSoccerBot(),
  init: createState,
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal,
  apply: (state, seat, action) => applyInput(state, seat, action),
  step: stepState,
  outcome,
  score,
  view,
};

export const miniSoccerMeta = {
  id: 108,
  slug: "mini-soccer",
  name: "Mini Soccer",
  arch: "RP",
  minTouchPoints: 2,
  hasBot: true,
} as const;

export const core = miniSoccerCore;
export const meta = miniSoccerMeta;
