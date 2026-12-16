import type { GameCore } from "../../match/types";
import { dartBot } from "./bot";
import {
  applyDart,
  initDart,
  isLegalDart,
  outcomeDart,
  scoreDart,
  stepDart,
  thrower,
  viewDart,
} from "./rules";
import type { DartAction, DartState, DartView } from "./types";

export * from "./board";
export * from "./bot";
export * from "./constants";
export * from "./plan";
export * from "./rules";
export * from "./turns";
export * from "./types";

/** Catalog metadata for game 23. */
export const metadata = {
  id: 23,
  slug: "dart-board",
  name: "Dart Board",
  arch: "AS",
  minTouchPoints: 1,
  hasBot: true,
} as const;

/**
 * A countdown dart duel from 301 with an exact finish. Real time because the sight sways on
 * steps; `actor` is the seat to throw (nobody during the result beat). One scoring round decides
 * the match.
 */
export const dartBoardCore: GameCore<DartState, DartAction, DartView> = {
  id: "23-dart-board",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: dartBot,
  init: initDart,
  actor: (state) => (state.phase === "aim" ? thrower(state) : null),
  isLegal: isLegalDart,
  apply: (state, seat, action) => applyDart(state, seat, action),
  step: (state) => stepDart(state),
  outcome: outcomeDart,
  score: scoreDart,
  view: viewDart,
};

export const core = dartBoardCore;
export const meta = metadata;
export const dartBoardMetadata = metadata;
