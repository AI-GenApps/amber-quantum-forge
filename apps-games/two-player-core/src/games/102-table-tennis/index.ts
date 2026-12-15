import type { GameCore } from "../../match/types";
import { createTennisBot } from "./bot";
import { apply, createState, isLegal, outcome, score, step, view } from "./rules";
import type { TennisAction, TennisState, TennisView } from "./types";

export { createTennisBot } from "./bot";
export * from "./constants";
export { ballAtY, endCrossing, flyBall, returnSpeed, spinFromSwing } from "./flight";
export { TENNIS_LEVELS } from "./plan";
export { clampRacket } from "./racket";
export * from "./types";

/** Table Tennis: both seats play at once, first to 7 points; one scoring match. */
export const tableTennisCore: GameCore<TennisState, TennisAction, TennisView> = {
  id: "102-table-tennis",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createTennisBot(),
  init: createState,
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal,
  apply: (state, seat, action) => apply(state, seat, action),
  step,
  outcome,
  score,
  view,
};

export const tableTennisMeta = {
  id: 102,
  slug: "table-tennis",
  name: "Table Tennis",
  arch: "RP",
  minTouchPoints: 2,
  hasBot: true,
} as const;

export const core = tableTennisCore;
export const meta = tableTennisMeta;
