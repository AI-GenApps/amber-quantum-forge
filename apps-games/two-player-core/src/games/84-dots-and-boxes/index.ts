import { createGridGame } from "../../kits/grid";
import type { GameCore } from "../../match/types";
import { type DotsView, dotsBot } from "./bot";
import { type DotsAction, type DotsState, dotsSpec } from "./rules";

export { DOTS_LEVELS, type DotsView, dotsBot } from "./bot";
export type { DotsAction, DotsState } from "./rules";

/** Catalog metadata for game 84. */
export const metadata = {
  id: 84,
  slug: "dots-and-boxes",
  name: "Dots and Boxes",
  arch: "GT",
  minTouchPoints: 1,
  hasBot: true,
} as const;

const grid = createGridGame<DotsState, DotsAction>(dotsSpec);

/** The core: a 6 by 6 dot grid, one round per match, a completed box earns another line. */
export const core: GameCore<DotsState, DotsAction, DotsView> = {
  ...grid,
  bot: dotsBot,
  botThinkTicks: { 1: 30, 2: 42, 3: 54 },
};

export const dotsAndBoxesCore = core;
export const dotsAndBoxesMetadata = metadata;
