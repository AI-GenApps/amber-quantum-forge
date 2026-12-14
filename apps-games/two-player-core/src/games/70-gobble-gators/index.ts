import { createGatorBot } from "./bot";
import { apply, initialState, isLegal, legalActions, outcome, step, view } from "./rules";
import type { GatorCore } from "./types";

export { chooseTarget, createGatorBot, GATOR_BOT_LEVELS, type GatorBotLevel } from "./bot";
export {
  BALL_LIFE_TICKS,
  BALL_RADIUS,
  CENTRE_Y,
  FLASH_TICKS,
  HIT_RADIUS,
  MAX_BALLS,
  NECK_BACK_TICKS,
  NECK_OUT_TICKS,
  NECK_TICKS,
  OWN_POINTS,
  POINTS_TO_WIN,
  RIVAL_POINTS,
  TABLE_HEIGHT,
  TABLE_WIDTH,
} from "./config";
export { halfOfY, isResting, type Point, toSeatFrame } from "./geometry";
export type {
  Ball,
  BallView,
  Flash,
  FlashView,
  GatorAction,
  GatorCore,
  GatorState,
  GatorView,
  Neck,
  NeckPhase,
  NeckView,
} from "./types";

/** Catalog metadata for game 70. */
export const metadata = {
  id: 70,
  slug: "gobble-gators",
  name: "Gobble Gators",
  arch: "RT",
  minTouchPoints: 2,
  hasBot: true,
} as const;

export const meta = metadata;

/** A fresh core with its own bot, so two seats (or two tests) never share a reaction timer. */
export const createGatorCore = (): GatorCore => ({
  id: "70-gobble-gators",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createGatorBot(),
  init: () => initialState(),
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal,
  apply: (state, seat, action) => apply(state, seat, action),
  step: (state, { rng }) => step(state, rng),
  legalActions,
  outcome,
  score: (state) => state.scores,
  view,
});

export const core = createGatorCore();
