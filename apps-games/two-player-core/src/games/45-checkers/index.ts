import { createGridGame } from "../../kits/grid";
import type { GameCore } from "../../match/types";
import { type CheckersView, checkersBot } from "./bot";
import { type CheckersAction, type CheckersState, checkersSpec } from "./rules";

export { type CheckersView, checkersBot } from "./bot";
export { evaluateCheckers } from "./evaluate";
export type { CheckersAction, CheckersState, Piece } from "./rules";

/** Catalog metadata for game 45. */
export const metadata = {
  id: 45,
  slug: "checkers",
  name: "Checkers",
  arch: "GT",
  minTouchPoints: 1,
  hasBot: true,
} as const;

const grid = createGridGame<CheckersState, CheckersAction>(checkersSpec);

/** The core: grid-turn rules from the grid kit, the bot being an alpha-beta search over whole turns. */
export const core: GameCore<CheckersState, CheckersAction, CheckersView> = {
  ...grid,
  bot: checkersBot,
};

export const checkersCore = core;
export const checkersMetadata = metadata;
