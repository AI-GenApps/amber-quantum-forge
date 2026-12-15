import type { GameCore } from "../../match/types";
import { createFlickBot } from "./bot";
import { applyAction, initFlick, isLegalAction, outcomeOf, stepFlick, viewOf } from "./rules";
import type { FlickAction, FlickState, FlickView } from "./types";

export { createFlickBot, FLICK_BOT_LEVELS, type FlickBotLevel } from "./bot";
export * from "./constants";
export { layoutFor, toFrame, turnPiece, turnVector } from "./frame";
export { kickoffLayout, simulate } from "./pitch";
export { powerOf } from "./rules";
export type {
  FlickAction,
  FlickPhase,
  FlickState,
  FlickView,
  LastFlick,
  Layout,
  Piece,
  PieceView,
  Pull,
} from "./types";

/** Catalog metadata for game 27. */
export const metadata = {
  id: 27,
  slug: "flick-soccer",
  name: "Flick Soccer",
  arch: "AS",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/**
 * Table football with flicked discs: take turns to flick one of five discs at the ball. First to 3
 * goals wins; after 12 flicks each the leader wins, level games play on in sudden death for up to
 * 4 more flicks each and are then a draw. One scoring match (`pointsToWin` 1, one round).
 *
 * The kind is "realtime" because the discs slide on fixed steps; `actor` is the seat to flick
 * during the aim phase and nobody while the pieces move.
 */
export const core: GameCore<FlickState, FlickAction, FlickView> = {
  id: "27-flick-soccer",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createFlickBot(),
  init: initFlick,
  actor: (state) => (state.phase === "aim" && state.winner === null ? state.turn : null),
  isLegal: isLegalAction,
  apply: (state, seat, action) => applyAction(state, seat, action),
  step: (state, { rng }) => stepFlick(state, rng),
  outcome: outcomeOf,
  score: (state) => state.goals,
  view: viewOf,
};

export const flickSoccerCore = core;
export const flickSoccerMetadata = metadata;
