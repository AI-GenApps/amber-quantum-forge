import { createGridGame } from "../../kits/grid";
import type { GameCore } from "../../match/types";
import { type SuperView, superBot } from "./bot";
import { type SuperAction, type SuperState, superSpec } from "./rules";

export { SUPER_LEVELS, type SuperView, superBot } from "./bot";
export { evaluateSuper } from "./evaluate";
export {
  type BoardOwner,
  CELL_COUNT,
  LINES,
  type Mark,
  markAt,
  type SuperAction,
  type SuperState,
} from "./rules";

/** Catalog metadata for game 9. */
export const metadata = {
  id: 9,
  slug: "super-tic-tac-toe",
  name: "Super Tic Tac Toe",
  arch: "GT",
  minTouchPoints: 1,
  hasBot: true,
} as const;

const grid = createGridGame<SuperState, SuperAction>(superSpec);

/** The core: nested tic-tac-toe on the grid kit, with the evaluation-based search bot. */
export const core: GameCore<SuperState, SuperAction, SuperView> = {
  ...grid,
  bot: superBot,
};

export const superTicTacToeCore = core;
export const meta = metadata;
export const superTicTacToeMetadata = metadata;
