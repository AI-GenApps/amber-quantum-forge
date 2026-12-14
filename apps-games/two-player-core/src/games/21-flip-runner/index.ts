import type { GameCore } from "../../match/types";
import { createFlipBot } from "./bot";
import { apply, initFlip, isLegal, outcome, score, step, view } from "./rules";
import type { FlipAction, FlipState, FlipView } from "./types";

export { createFlipBot, FLIP_BOT_LEVELS, type FlipBotLevel } from "./bot";
export { canFlip } from "./rules";
export type {
  FlipAction,
  FlipResult,
  FlipState,
  FlipView,
  Runner,
  ViewZone,
  Wall,
  Zone,
  ZoneKind,
} from "./types";
export {
  BASE_SPEED,
  CORRIDOR_WIDTH,
  distanceAtTick,
  FIRST_ZONE_AT,
  FLIP_TICKS,
  hitsZone,
  MAX_SPEED,
  OTHER_WALL_SECONDS,
  POINTS_PER_METRE,
  planZones,
  RECOVER_TICKS,
  ROUND_CAP_TICKS,
  RUNNER_LEN,
  SAME_WALL_GAP,
  SIGHT,
  speedAtDistance,
  speedAtTick,
  TICKS_PER_SECOND,
  VIEW_ZONES,
  ZONE_MAX,
  ZONE_MIN,
} from "./zones";

/** Catalog metadata for game 21. */
export const metadata = {
  id: 21,
  slug: "flip-runner",
  name: "Flip Runner",
  arch: "RP",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** Wall-flipping survival run in two corridors with the same zones: first to 3 rounds, at most 5. */
export const core: GameCore<FlipState, FlipAction, FlipView> = {
  id: "21-flip-runner",
  kind: "realtime",
  match: { pointsToWin: 3, maxRounds: 5 },
  bot: createFlipBot(),
  init: ({ rng }) => initFlip(rng),
  actor: (state) => (state.result === null ? "both" : null),
  isLegal,
  apply: (state, seat, action) => apply(state, seat, action),
  step: (state) => step(state),
  outcome,
  score,
  view,
};

export const flipRunnerCore = core;
export const flipRunnerMetadata = metadata;
