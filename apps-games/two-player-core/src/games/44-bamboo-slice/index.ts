import type { GameCore } from "../../match/types";
import { bambooBot } from "./bot";
import { MATCH } from "./constants";
import { swipeFor } from "./flight";
import { apply, initialState, isLegal, outcome, standing } from "./rules";
import { step } from "./step";
import type { BambooAction, BambooState, BambooView } from "./types";
import { view } from "./view";

export * from "./bot";
export * from "./constants";
export * from "./flight";
export * from "./rules";
export { step } from "./step";
export * from "./types";
export { view } from "./view";

export const meta = {
  id: 44,
  slug: "bamboo-slice",
  name: "Bamboo Slice",
  arch: "AS",
  minTouchPoints: 1,
  hasBot: true,
} as const;

/** Headings of the swipes `legalActions` offers, in degrees. */
const LEGAL_HEADINGS = [-35, -20, -10, 0, 10, 20, 35] as const;
const LEGAL_SPINS = [-1, 0, 1] as const;

const legalActions = (state: BambooState, seat: "p1" | "p2"): readonly BambooAction[] => {
  const all = LEGAL_HEADINGS.flatMap((h) =>
    LEGAL_SPINS.map((s) => swipeFor((h * Math.PI) / 180, s)),
  );
  return all.filter((action) => isLegal(state, seat, action));
};

/** Realtime because the star flies on steps; `actor` is the seat that is throwing. */
export const bambooSliceCore: GameCore<BambooState, BambooAction, BambooView> = {
  id: "44-bamboo-slice",
  kind: "realtime",
  match: MATCH,
  bot: bambooBot,
  init: initialState,
  actor: (state) => (state.stage === "over" ? null : state.turn),
  isLegal,
  apply: (state, seat, action) => apply(state, seat, action),
  step: (state) => step(state),
  legalActions,
  outcome,
  score: (state) => ({ p1: standing(state.canes.p1), p2: standing(state.canes.p2) }),
  view,
};

export const core = bambooSliceCore;
export default bambooSliceCore;
