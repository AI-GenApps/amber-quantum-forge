import type { GameCore } from "../../match/types";
import { createBumperBot } from "./bot";
import { applyInput, createState, isLegal, outcome, stepState, view } from "./rules";
import type { BumperAction, BumperState, BumperView } from "./types";

export { createBumperBot } from "./bot";
export * from "./constants";
export { deckAt, edgeDistance, onDeck } from "./deck";
export { clampStick } from "./rules";
export * from "./types";

/** Bumper Arena: steer a round cart, shove the rival off the shrinking deck; best of 3 rounds. */
export const bumperArenaCore: GameCore<BumperState, BumperAction, BumperView> = {
  id: "104-bumper-arena",
  kind: "realtime",
  match: { pointsToWin: 2, maxRounds: 3 },
  bot: createBumperBot(),
  init: createState,
  actor: (state) => (outcome(state) === null ? "both" : null),
  isLegal,
  apply: (state, seat, action) => applyInput(state, seat, action),
  step: stepState,
  outcome,
  view,
};

export const bumperArenaMeta = {
  id: 104,
  slug: "bumper-arena",
  name: "Bumper Arena",
  arch: "RP",
  minTouchPoints: 2,
  hasBot: true,
} as const;

export const core = bumperArenaCore;
export const meta = bumperArenaMeta;
