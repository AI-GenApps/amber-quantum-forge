import type { Seat } from "../../match/seats";
import type { GameCore } from "../../match/types";
import { slingBot } from "./bot";
import { MATCH } from "./constants";
import { acrossCount, apply, initialState, isLegal, outcome } from "./rules";
import { step } from "./step";
import type { SlingAction, SlingState, SlingView } from "./types";
import { view } from "./view";

export * from "./bot";
export * from "./constants";
export * from "./frame";
export * from "./rink";
export * from "./rules";
export { step } from "./step";
export * from "./types";
export { view } from "./view";

export const meta = {
  id: 68,
  slug: "sling-puck",
  name: "Sling Puck",
  arch: "AS",
  minTouchPoints: 1,
  hasBot: true,
} as const;

/** Every puck the seat owns, pulled straight back at a few powers, plus release and cancel. */
const legalActions = (state: SlingState, seat: Seat): readonly SlingAction[] => {
  const pulls: SlingAction[] = state.pucks
    .filter((puck) => puck.owner === seat)
    .flatMap((puck) => [
      { type: "aim", puck: puck.id, dx: 0, dy: 20 } as const,
      { type: "aim", puck: puck.id, dx: 0, dy: 40 } as const,
    ]);
  const all: SlingAction[] = [...pulls, { type: "release" }, { type: "cancel" }];
  return all.filter((action) => isLegal(state, seat, action));
};

/** Realtime because the pucks slide on steps; `actor` is the seat to flick. */
export const slingPuckCore: GameCore<SlingState, SlingAction, SlingView> = {
  id: "68-sling-puck",
  kind: "realtime",
  match: MATCH,
  bot: slingBot,
  init: initialState,
  actor: (state) => (state.stage === "over" ? null : state.turn),
  isLegal,
  apply: (state, seat, action) => apply(state, seat, action),
  step: (state, { rng }) => step(state, rng),
  legalActions,
  outcome,
  score: (state) => ({
    p1: state.pucks.length / 2 - acrossCount(state.pucks, "p1"),
    p2: state.pucks.length / 2 - acrossCount(state.pucks, "p2"),
  }),
  view,
};

export const core = slingPuckCore;
export default slingPuckCore;
