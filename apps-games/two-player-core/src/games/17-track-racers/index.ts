import type { GameCore } from "../../match/types";
import { createTrackBot } from "./bot";
import {
  applyThrottle,
  initTrack,
  isLegalThrottle,
  outcomeOf,
  scoreOf,
  stepTrack,
  viewOf,
} from "./rules";
import type { TrackAction, TrackState, TrackView } from "./types";

export { createTrackBot, DRIVING } from "./bot";
export * from "./constants";
export type { Ahead } from "./track";
export { aheadOf, flamesAt, insideBend, lapPosition, lapsDone } from "./track";
export type { Car, CarView, TrackAction, TrackState, TrackView } from "./types";

/** Catalog metadata for game 17. */
export const metadata = {
  id: 17,
  slug: "track-racers",
  name: "Track Racers",
  arch: "RT",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/**
 * Hold-to-race lap race on one loop: first car over 3 laps wins the round, first to 2 rounds wins
 * the match. Both seats act at once; a hot car in a bend spins out.
 */
export const core: GameCore<TrackState, TrackAction, TrackView> = {
  id: "17-track-racers",
  kind: "realtime",
  match: { pointsToWin: 2, maxRounds: 3 },
  bot: createTrackBot(),
  init: ({ firstSeat }) => initTrack(firstSeat),
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal: isLegalThrottle,
  apply: (state, seat, action) => applyThrottle(state, seat, action),
  step: (state) => stepTrack(state),
  outcome: outcomeOf,
  score: scoreOf,
  view: viewOf,
};

export const trackRacersCore = core;
export const trackRacersMetadata = metadata;
