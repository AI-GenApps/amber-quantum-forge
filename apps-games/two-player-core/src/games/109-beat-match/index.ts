import type { GameCore } from "../../match/types";
import { createBeatBot } from "./bot";
import { apply, initBeat, isLegal, outcome, score, step, view } from "./rules";
import type { BeatState, BeatView, TapAction } from "./types";

export { BEAT_BOT_LEVELS, type BeatBotLevel, createBeatBot } from "./bot";
export {
  BEAT_TICKS,
  BEATS,
  BPM,
  LEAD_IN_TICKS,
  MAX_RUN,
  planChart,
  SCROLL_TICKS,
  songEnd,
  TAIL_TICKS,
  TICKS_PER_SECOND,
} from "./chart";
export {
  addPoints,
  GOOD_TICKS,
  judgeTap,
  LOCK_TICKS,
  NEAR_TICKS,
  PERFECT_TICKS,
  POINTS,
  targetNote,
} from "./judge";
export type {
  BeatNote,
  BeatResult,
  BeatState,
  BeatView,
  Flash,
  Judgement,
  Lane,
  LaneView,
  SeatState,
  TapAction,
  ViewNote,
} from "./types";

/** Catalog metadata for game 109. */
export const metadata = {
  id: 109,
  slug: "beat-match",
  name: "Beat Match",
  arch: "RT",
  minTouchPoints: 4,
  hasBot: true,
} as const;

/** Two-lane rhythm duel on one shared chart: one song, more points wins, equal is a draw. */
export const core: GameCore<BeatState, TapAction, BeatView> = {
  id: "109-beat-match",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createBeatBot(),
  init: ({ rng }) => initBeat(rng),
  actor: (state) => (state.result === null ? "both" : null),
  isLegal,
  apply: (state, seat, action) => apply(state, seat, action),
  step: (state) => step(state),
  outcome,
  score,
  view,
};

export const beatMatchCore = core;
export const beatMatchMetadata = metadata;
