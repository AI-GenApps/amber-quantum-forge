import type { GameCore } from "../../match/types";
import { bowlingBot } from "./bot";
import {
  applyBowling,
  initBowling,
  isLegalBowling,
  outcomeBowling,
  scoreBowling,
  stepBowling,
  viewBowling,
} from "./rules";
import type { BowlAction, BowlState, BowlView } from "./types";

export * from "./bot";
export * from "./constants";
export * from "./lane";
export * from "./rules";
export * from "./scoring";
export * from "./types";

/** Catalog metadata for game 79. */
export const metadata = {
  id: 79,
  slug: "ten-pin-bowling",
  name: "Ten Pin Bowling",
  arch: "AS",
  minTouchPoints: 1,
  hasBot: true,
} as const;

/**
 * A ten-pin duel over four frames with strike and spare bonuses. Real time because the ball and
 * the pins move on steps; `actor` is the seat to roll (nobody while the ball runs or during the
 * result beat). One scoring round decides the match.
 */
export const tenPinBowlingCore: GameCore<BowlState, BowlAction, BowlView> = {
  id: "79-ten-pin-bowling",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: bowlingBot,
  init: initBowling,
  actor: (state) => (state.stage === "aim" ? state.seat : null),
  isLegal: isLegalBowling,
  apply: (state, seat, action) => applyBowling(state, seat, action),
  step: stepBowling,
  outcome: outcomeBowling,
  score: scoreBowling,
  view: viewBowling,
};

export const core = tenPinBowlingCore;
export const meta = metadata;
export const tenPinBowlingMetadata = metadata;
