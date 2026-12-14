import type { GameCore } from "../../match/types";
import { bullseyeBot } from "./bot";
import {
  applyBullseye,
  initBullseye,
  isLegalBullseye,
  outcomeBullseye,
  scoreBullseye,
  shooter,
  stepBullseye,
  viewBullseye,
} from "./rules";
import type { BullseyeAction, BullseyeState, BullseyeView } from "./types";

export * from "./bot";
export * from "./constants";
export * from "./rules";
export * from "./scoring";
export * from "./turns";
export * from "./types";

/** Catalog metadata for game 18. */
export const metadata = {
  id: 18,
  slug: "bullseye-bow",
  name: "Bullseye Bow",
  arch: "AS",
  minTouchPoints: 1,
  hasBot: true,
} as const;

/**
 * Archery over three ends. Real time because the sight sways on steps; `actor` is the seat whose
 * turn it is (nobody during the result beat). One scoring round decides the match.
 */
export const bullseyeBowCore: GameCore<BullseyeState, BullseyeAction, BullseyeView> = {
  id: "18-bullseye-bow",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: bullseyeBot,
  init: initBullseye,
  actor: (state) => (state.phase === "aim" ? shooter(state) : null),
  isLegal: isLegalBullseye,
  apply: (state, seat, action) => applyBullseye(state, seat, action),
  step: (state) => stepBullseye(state),
  outcome: outcomeBullseye,
  score: scoreBullseye,
  view: viewBullseye,
};

export const core = bullseyeBowCore;
export const meta = metadata;
export const bullseyeBowMetadata = metadata;
