import type { GameCore } from "../../match/types";
import { createHammerBot } from "./bot";
import { apply, initHammer, isLegal, outcome, step, view } from "./rules";
import type { HammerAction, HammerState, HammerView } from "./types";

export {
  createHammerBot,
  HAMMER_BOT_LEVELS,
  type HammerBotLevel,
  PANIC_DELAY_SECONDS,
  ticksToCentre,
} from "./bot";
export {
  AUTO_FIRE_TICKS,
  angleAt,
  BELL_ANGLE,
  hitScore,
  isBell,
  MAX_ANGLE,
  PERIOD,
  RESULT_TICKS,
  SWING_SPEEDS,
  SWINGS,
  speedFor,
} from "./gauge";
export type { HammerAction, HammerPhase, HammerState, HammerView } from "./types";

/** Catalog metadata for game 59. */
export const metadata = {
  id: 59,
  slug: "hammer-strike",
  name: "Hammer Strike",
  arch: "RT",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** Strength-meter timing duel: three swings each, best total wins, sudden death on a tie. */
export const core: GameCore<HammerState, HammerAction, HammerView> = {
  id: "59-hammer-strike",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createHammerBot(),
  init: ({ rng }) => initHammer(rng),
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal,
  apply: (state, seat, action) => apply(state, seat, action),
  step: (state, { rng }) => step(state, rng),
  outcome,
  score: (state) => state.totals,
  view,
};

export const hammerStrikeCore = core;
export const hammerStrikeMetadata = metadata;
