import type { GameCore } from "../../match/types";
import { createTankBot } from "./bot";
import { applyInput, createState, isLegal, outcome, stepState, view } from "./rules";
import type { TankAction, TankSeatView, TankState } from "./types";

export { createTankBot } from "./bot";
export * from "./constants";
export { clampStick } from "./rules";
export * from "./types";

/** Tank Duel: drive and shoot with two sticks; 3 hit points each, best of 3 rounds. */
export const tankDuelCore: GameCore<TankState, TankAction, TankSeatView> = {
  id: "40-tank-duel",
  kind: "realtime",
  match: { pointsToWin: 2, maxRounds: 3 },
  bot: createTankBot(),
  init: createState,
  actor: (state) => (state.over === null ? "both" : null),
  isLegal,
  apply: (state, seat, action) => applyInput(state, seat, action),
  step: stepState,
  outcome,
  score: (state) => ({ p1: state.tanks.p1.hp, p2: state.tanks.p2.hp }),
  view,
};

export const tankDuelMeta = {
  id: 40,
  slug: "tank-duel",
  name: "Tank Duel",
  arch: "RP",
  minTouchPoints: 4,
  hasBot: true,
} as const;

export const core = tankDuelCore;
export const meta = tankDuelMeta;
