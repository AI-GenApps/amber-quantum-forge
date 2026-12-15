import type { Seat } from "../../match/seats";
import type { GameCore } from "../../match/types";
import { carromBot } from "./bot";
import { BOT_THINK_TICKS, MATCH } from "./constants";
import { apply, initialState, isLegal, outcome, scoreOf } from "./rules";
import { step } from "./step";
import type { CarromAction, CarromState, CarromView } from "./types";
import { view } from "./view";

export * from "./bot";
export * from "./constants";
export * from "./frame";
export * from "./layout";
export * from "./model";
export * from "./plan";
export * from "./rules";
export { step } from "./step";
export * from "./strike";
export * from "./table";
export * from "./types";
export { view } from "./view";

/** Catalog metadata for game 86. */
export const metadata = {
  id: 86,
  slug: "carrom",
  name: "Carrom",
  arch: "AS",
  minTouchPoints: 1,
  hasBot: true,
} as const;

/** A few safe actions for tests and simple bots: slide to the middle, pull straight back, release, cancel. */
const legalActions = (state: CarromState, seat: Seat): readonly CarromAction[] => {
  const all: CarromAction[] = [
    { type: "slide", x: 0.5 },
    { type: "aim", dx: 0, dy: 20 },
    { type: "aim", dx: 0, dy: 40 },
    { type: "release" },
    { type: "cancel" },
  ];
  return all.filter((action) => isLegal(state, seat, action));
};

/**
 * A strike duel on a four-pocket board: pot all nine of your pucks, and the queen only after one
 * of your own, covered by another. Real time because the pieces roll on steps; `actor` is the
 * seat to strike.
 */
export const core: GameCore<CarromState, CarromAction, CarromView> = {
  id: "86-carrom",
  kind: "realtime",
  match: MATCH,
  bot: carromBot,
  botThinkTicks: BOT_THINK_TICKS,
  init: initialState,
  actor: (state) => (state.stage === "slide" || state.stage === "aim" ? state.turn : null),
  isLegal,
  apply: (state, seat, action) => apply(state, seat, action),
  step: (state, { rng }) => step(state, rng),
  legalActions,
  outcome,
  score: scoreOf,
  view,
};

export const carromCore = core;
export const carromMetadata = metadata;
export default core;
