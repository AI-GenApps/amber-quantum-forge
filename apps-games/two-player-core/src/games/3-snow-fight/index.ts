import type { GameCore } from "../../match/types";
import { snowBot } from "./bot";
import { MATCH } from "./constants";
import { apply, initialState, isLegal, outcome, step } from "./rules";
import type { SnowAction, SnowState, SnowView } from "./types";
import { view } from "./view";

export * from "./bot";
export * from "./constants";
export * from "./flight";
export * from "./rules";
export * from "./terrain";
export * from "./types";
export { view } from "./view";

export const meta = {
  id: 3,
  slug: "snow-fight",
  name: "Snow Fight",
  arch: "AS",
  minTouchPoints: 1,
  hasBot: true,
} as const;

/** Realtime because the flight and the aim timer run on steps; `actor` is the seat whose turn it is. */
export const snowFightCore: GameCore<SnowState, SnowAction, SnowView> = {
  id: "3-snow-fight",
  kind: "realtime",
  match: MATCH,
  bot: snowBot,
  init: initialState,
  actor: (state) => (state.stage === "over" ? null : state.turn),
  isLegal,
  apply: (state, seat, action) => apply(state, seat, action),
  step: (state) => step(state),
  legalActions: (state, seat) =>
    (["release", "cancel"] as const)
      .map((type) => ({ type }) as const)
      .filter((action) => isLegal(state, seat, action)),
  outcome,
  score: (state) => state.health,
  view,
};

export const core = snowFightCore;
export default snowFightCore;
