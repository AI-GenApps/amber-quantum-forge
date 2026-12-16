import { createGridGame } from "../../kits/grid";
import type { GameCore } from "../../match/types";
import { type FourView, fourInARowBot } from "./bot";
import { evaluateFour } from "./evaluate";
import { type FourAction, type FourState, fourInARowSpec } from "./rules";

export { type FourView, fourInARowBot } from "./bot";
export type { FourAction, FourState } from "./rules";

/** Catalog metadata for game 103. */
export const metadata = {
  id: 103,
  slug: "four-in-a-row",
  name: "Four in a Row",
  arch: "GT",
  minTouchPoints: 1,
  hasBot: true,
} as const;

const grid = createGridGame<FourState, FourAction>({ ...fourInARowSpec, evaluate: evaluateFour });

/** The core: grid-turn rules from the grid kit, the strongest bot being a depth-7 alpha-beta search. */
export const core: GameCore<FourState, FourAction, FourView> = {
  ...grid,
  bot: fourInARowBot,
  botThinkTicks: { 1: 36, 2: 48, 3: 60 },
};

export const fourInARowCore = core;
export const fourInARowMetadata = metadata;
