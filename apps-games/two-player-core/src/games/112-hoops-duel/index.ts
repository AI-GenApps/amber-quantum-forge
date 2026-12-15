import type { GameCore } from "../../match/types";
import { createHoopsBot } from "./bot";
import { applyAction, initHoops, isLegalAction, outcomeOf, stepHoops, viewOf } from "./rules";
import type { HoopsAction, HoopsState, HoopsView } from "./types";

export { flightSteps, hoopOf, restingBall, spreadOf } from "./ball";
export { createHoopsBot, HOOPS_BOT_LEVELS, type HoopsBotLevel } from "./bot";
export * from "./constants";
export { stickToCourt, toFrame, turnVector } from "./frame";
export { canPick } from "./rules";
export type {
  Ball,
  Basket,
  HoopsAction,
  HoopsPhase,
  HoopsState,
  HoopsView,
  Player,
  PlayerView,
  ReleaseAction,
  SteerAction,
} from "./types";

/** Catalog metadata for game 112. */
export const metadata = {
  id: 112,
  slug: "hoops-duel",
  name: "Hoops Duel",
  arch: "RP",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/**
 * One-on-one hoops seen from above, with a lofted ball: pick up the loose ball in your half, carry
 * it and lift your thumb to shoot at the far hoop. First to 5 baskets wins; a 150 s guard ends a
 * stalled match for the leader (level is a draw). One scoring match, one continuous round.
 */
export const core: GameCore<HoopsState, HoopsAction, HoopsView> = {
  id: "112-hoops-duel",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createHoopsBot(),
  init: initHoops,
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal: isLegalAction,
  apply: (state, seat, action, { rng }) => applyAction(state, seat, action, rng),
  step: (state, { rng }) => stepHoops(state, rng),
  outcome: outcomeOf,
  score: (state) => state.baskets,
  view: viewOf,
};

export const hoopsDuelCore = core;
export const hoopsDuelMetadata = metadata;
