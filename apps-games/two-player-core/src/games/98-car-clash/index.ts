import type { GameCore } from "../../match/types";
import { createCarBot } from "./bot";
import { applyInput, createState, isLegal, outcome, score, stepState, view } from "./rules";
import type { CarAction, CarClashView, CarState } from "./types";

export { createCarBot } from "./bot";
export * from "./constants";
export { arenaContact, CAR_CIRCLES, circlesOf, headingOf, headOf, plankContact } from "./geometry";
export { CAR_LEVELS } from "./plan";
export * from "./types";

/**
 * Car Clash: drive, jump and flip a small car to land a body hit on the rival's head; first to 5
 * head hits wins. One scoring match (an inner score), so `pointsToWin` is 1.
 */
export const carClashCore: GameCore<CarState, CarAction, CarClashView> = {
  id: "98-car-clash",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createCarBot(),
  init: createState,
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal,
  apply: (state, seat, action) => applyInput(state, seat, action),
  step: stepState,
  outcome,
  score,
  view,
};

export const carClashMeta = {
  id: 98,
  slug: "car-clash",
  name: "Car Clash",
  arch: "RP",
  minTouchPoints: 4,
  hasBot: true,
} as const;

export const core = carClashCore;
export const meta = carClashMeta;
