import { createGridGame } from "../../kits/grid";
import type { GameCore } from "../../match/types";
import { type ReversiView, reversiBot } from "./bot";
import { type ReversiAction, type ReversiState, reversiSpecBase } from "./rules";

export { REVERSI_LEVELS, type ReversiView, reversiBot } from "./bot";
export type { ReversiAction, ReversiState } from "./rules";

/** Catalog metadata for game 90. */
export const metadata = {
  id: 90,
  slug: "reversi",
  name: "Reversi",
  arch: "GT",
  minTouchPoints: 1,
  hasBot: true,
} as const;

const grid = createGridGame<ReversiState, ReversiAction>(reversiSpecBase);

/** The core: grid-turn rules from the grid kit; one round per match, most discs wins. */
export const core: GameCore<ReversiState, ReversiAction, ReversiView> = {
  ...grid,
  bot: reversiBot,
  botThinkTicks: { 1: 36, 2: 48, 3: 60 },
};

export const reversiCore = core;
export const reversiMetadata = metadata;
