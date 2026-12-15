import type { GameCore } from "../../match/types";
import { createCarBot } from "./bot";
import { MATCH } from "./constants";
import { applyInput, initialState, isLegalInput, lapOf, outcomeOf, stepCars } from "./rules";
import type { CarAction, CarState, RaceView } from "./types";
import { viewOf } from "./view";

export { createCarBot } from "./bot";
export * from "./constants";
export * from "./types";

/** Catalog metadata for game 39. */
export const metadata = {
  id: 39,
  slug: "circuit-cars",
  name: "Circuit Cars",
  arch: "RP",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/**
 * Steer a car round an oval with a stick: first to finish 7 laps wins. One scoring match; the race
 * ends after 180 s and the car further round wins.
 */
export const core: GameCore<CarState, CarAction, RaceView> = {
  id: "39-circuit-cars",
  kind: "realtime",
  match: MATCH,
  bot: createCarBot(),
  init: initialState,
  actor: (state) => (state.result === null ? "both" : null),
  isLegal: isLegalInput,
  apply: (state, seat, action) => applyInput(state, seat, action),
  step: (state, { rng }) => stepCars(state, rng),
  outcome: outcomeOf,
  score: (state) => ({ p1: lapOf(state.cars.p1), p2: lapOf(state.cars.p2) }),
  view: viewOf,
};

export const circuitCarsCore = core;
export const circuitCarsMetadata = metadata;
