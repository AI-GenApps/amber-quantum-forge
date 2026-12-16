import { createGridGame } from "../../kits/grid";
import type { GameCore } from "../../match/types";
import { type MancalaView, mancalaBot } from "./bot";
import { type MancalaAction, type MancalaState, mancalaSpec } from "./rules";

export { MANCALA_LEVELS, type MancalaView, mancalaBot, mancalaModel } from "./bot";
export { evaluateMancala } from "./evaluate";
export {
  type MancalaAction,
  type MancalaMove,
  type MancalaState,
  oppositePit,
  PITS,
  START_STONES,
  TOTAL_STONES,
} from "./rules";

/** Catalog metadata for game 58. */
export const metadata = {
  id: 58,
  slug: "mancala",
  name: "Mancala",
  arch: "GT",
  minTouchPoints: 1,
  hasBot: true,
} as const;

const grid = createGridGame<MancalaState, MancalaAction>(mancalaSpec);

/** The core: grid-turn rules (sowing, capture, extra turn) with the search bot in place of the kit default. */
export const core: GameCore<MancalaState, MancalaAction, MancalaView> = {
  ...grid,
  bot: mancalaBot,
};

export const mancalaCore = core;
export const meta = metadata;
export const mancalaMetadata = metadata;
