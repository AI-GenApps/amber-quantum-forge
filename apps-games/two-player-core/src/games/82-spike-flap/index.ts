import type { GameCore } from "../../match/types";
import { createSpikeBot } from "./bot";
import { apply, initSpike, isLegal, outcome, step, survival, view } from "./rules";
import type { FlapAction, SpikeState, SpikeView } from "./types";

export { createSpikeBot, LOOKAHEAD_TICKS, SPIKE_BOT_LEVELS, type SpikeBotLevel } from "./bot";
export {
  FLAP_SPEED,
  GRAVITY,
  MAX_FALL_SPEED,
  survival,
  touchesSpike,
} from "./rules";
export type {
  Bird,
  FlapAction,
  FlapResult,
  SpikeState,
  SpikeView,
  Wave,
  WaveSide,
} from "./types";
export {
  BASE_SPIKE,
  BIRD_RADIUS,
  BIRD_X,
  FIRST_WAVE_TICKS,
  MAX_COMBINED_DEPTH,
  planWaves,
  ROUND_CAP_TICKS,
  SKY_HEIGHT,
  SKY_WIDTH,
  spikeDepth,
  WAVE_TICKS,
  waveDepth,
} from "./waves";

/** Catalog metadata for game 82. */
export const metadata = {
  id: 82,
  slug: "spike-flap",
  name: "Spike Flap",
  arch: "RT",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** Survival flap duel against shared spike waves: first to 3 rounds, at most 5. */
export const core: GameCore<SpikeState, FlapAction, SpikeView> = {
  id: "82-spike-flap",
  kind: "realtime",
  match: { pointsToWin: 3, maxRounds: 5 },
  bot: createSpikeBot(),
  init: ({ rng }) => initSpike(rng),
  actor: (state) => (state.result === null ? "both" : null),
  isLegal,
  apply: (state, seat, action) => apply(state, seat, action),
  step: (state) => step(state),
  outcome,
  score: survival,
  view,
};

export const spikeFlapCore = core;
export const spikeFlapMetadata = metadata;
