import type { GameCore } from "../../match/types";
import { castleBot } from "./bot";
import { MATCH } from "./constants";
import { apply, initialState, isLegal, outcome, step } from "./rules";
import type { CastleAction, CastleState, CastleView } from "./types";
import { view } from "./view";

export * from "./bot";
export * from "./constants";
export * from "./plan";
export * from "./rules";
export * from "./soldiers";
export * from "./types";
export { view } from "./view";

export const meta = {
  id: 78,
  slug: "castle-smash",
  name: "Castle Smash",
  arch: "RT",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** Real time, both seats at once: hold to charge the cannon, lift to fire at the marching army. */
export const castleSmashCore: GameCore<CastleState, CastleAction, CastleView> = {
  id: "78-castle-smash",
  kind: "realtime",
  match: MATCH,
  bot: castleBot,
  init: initialState,
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal,
  apply: (state, seat, action) => apply(state, seat, action),
  step: (state) => step(state),
  legalActions: (state, seat) =>
    ([true, false] as const)
      .map((on) => ({ type: "charge", on }) as const)
      .filter((action) => isLegal(state, seat, action)),
  outcome,
  score: (state) => state.points,
  view,
};

export const core = castleSmashCore;
export default castleSmashCore;
