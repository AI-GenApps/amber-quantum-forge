import type { GameCore } from "../../match/types";
import { createCourtBot } from "./bot";
import { applyJump, createState, isLegal, outcome, scoreOf, stepState, viewOf } from "./rules";
import type { CourtState, CourtView, JumpAction } from "./types";

export { createCourtBot } from "./bot";
export * from "./constants";
export { advanceBall, hitVelocity, racketY } from "./flight";
export * from "./types";

/** Catalog metadata for game 24. */
export const metadata = {
  id: 24,
  slug: "court-hop",
  name: "Court Hop",
  arch: "RP",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/**
 * Court Hop: a side-view racket duel. Each seat only jumps; a centre hit sends the ball back fast.
 * One scoring match to 5 rally points (an inner score), so `pointsToWin` is 1 and there is one round.
 */
export const core: GameCore<CourtState, JumpAction, CourtView> = {
  id: "24-court-hop",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createCourtBot(),
  init: createState,
  actor: (state) => (outcome(state) === null ? "both" : null),
  isLegal,
  apply: (state, seat) => applyJump(state, seat),
  step: stepState,
  legalActions: (state, seat) => (isLegal(state, seat, { type: "jump" }) ? [{ type: "jump" }] : []),
  outcome,
  score: scoreOf,
  view: viewOf,
};

export const courtHopCore = core;
export const courtHopMetadata = metadata;
export const meta = metadata;
