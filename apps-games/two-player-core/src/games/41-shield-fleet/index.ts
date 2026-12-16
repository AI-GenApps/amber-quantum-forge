import type { GameCore } from "../../match/types";
import { createShieldBot } from "./bot";
import { applyAction, initShield, isLegalAction, outcomeOf, stepShield, viewOf } from "./rules";
import type { ShieldAction, ShieldState, ShieldView } from "./types";

export {
  createShieldBot,
  SHIELD_BOT_LEVELS,
  SHIELD_REACTION,
  type ShieldBotLevel,
  threatOf,
} from "./bot";
export * from "./constants";
export { ballSpeed, crossingX, shotGapSeconds } from "./flight";
export { hullY, shieldY } from "./geometry";
export { clampAim } from "./rules";
export type {
  BallView,
  Boat,
  Cannonball,
  ShieldAction,
  ShieldState,
  ShieldView,
  Shot,
  ShotEvent,
  Telegraph,
} from "./types";

/** Catalog metadata for game 41. */
export const metadata = {
  id: 41,
  slug: "shield-fleet",
  name: "Shield Fleet",
  arch: "RP",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** Slide a shield to block the rival boat's cannonballs; first to 10 hits wins. */
export const core: GameCore<ShieldState, ShieldAction, ShieldView> = {
  id: "41-shield-fleet",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createShieldBot(),
  init: initShield,
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal: isLegalAction,
  apply: (state, seat, action) => applyAction(state, seat, action),
  step: (state) => stepShield(state),
  outcome: outcomeOf,
  score: (state) => state.hits,
  view: viewOf,
};

export const shieldCore = core;
export const shieldMetadata = metadata;
