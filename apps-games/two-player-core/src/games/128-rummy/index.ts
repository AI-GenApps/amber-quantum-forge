import type { GameCore } from "../../match/types";
import { rummyBot } from "./bot";
import { apply, initialState, isLegal, legalActions, outcome, score, view } from "./rules";
import type { RummyAction, RummyState, RummyView } from "./types";

export { bestGroups, type Grouping, isRun, looseOf, points, total } from "./groups";
export { LIMIT } from "./rules";
export * from "./types";

/** Catalog metadata for game 128. */
export const meta = {
  id: 128,
  slug: "rummy",
  name: "Rummy",
  arch: "CD",
  minTouchPoints: 1,
  hasBot: true,
} as const;

/**
 * Seven cards each: make sets and runs, keep the loose points low and close. Several deals from 50
 * points down live inside one core round, so one phone, the bot and an online table all play the
 * same match.
 */
export const core: GameCore<RummyState, RummyAction, RummyView> = {
  id: "128-rummy",
  kind: "turn",
  match: { pointsToWin: 1, maxRounds: 1 },
  passDevice: true,
  bot: rummyBot,
  botThinkTicks: { 1: 60, 2: 48, 3: 36 },
  init: initialState,
  actor: (state) => state.turn,
  isLegal,
  apply: (state, seat, action, { rng }) => apply(state, seat, action, rng),
  legalActions,
  outcome,
  score,
  view,
};
