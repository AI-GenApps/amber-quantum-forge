import type { GameCore } from "../../match/types";
import { cannonBot } from "./bot";
import { MATCH } from "./constants";
import { apply, initialState, isLegal, outcome, step } from "./rules";
import type { CannonAction, CannonState, CannonView } from "./types";
import { view } from "./view";

export * from "./bot";
export * from "./constants";
export * from "./flight";
export * from "./rules";
export * from "./terrain";
export * from "./types";
export { view } from "./view";

export const meta = {
  id: 25,
  slug: "cannon-duel",
  name: "Cannon Duel",
  arch: "AS",
  minTouchPoints: 1,
  hasBot: true,
} as const;

/** Realtime because the timing bars run on steps; `actor` is the seat whose turn it is. */
export const cannonDuelCore: GameCore<CannonState, CannonAction, CannonView> = {
  id: "25-cannon-duel",
  kind: "realtime",
  match: MATCH,
  bot: cannonBot,
  init: initialState,
  actor: (state) => (state.stage === "over" ? null : state.turn),
  isLegal,
  apply: (state, seat, action) => apply(state, seat, action),
  step: (state, { rng }) => step(state, rng),
  legalActions: (state, seat) => (isLegal(state, seat, { type: "stop" }) ? [{ type: "stop" }] : []),
  outcome,
  score: (state) => ({
    p1: state.winner === "p1" ? 1 : 0,
    p2: state.winner === "p2" ? 1 : 0,
  }),
  view,
};

export const core = cannonDuelCore;
export default cannonDuelCore;
