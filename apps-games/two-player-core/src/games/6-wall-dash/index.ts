import { createGridGame } from "../../kits/grid";
import type { GameCore } from "../../match/types";
import { wallDashBot } from "./bot";
import { isLegalAction, wallDashSpec } from "./rules";
import type { WallDashView } from "./search";
import type { WallDashAction, WallDashState } from "./types";

export { createWallDashBot, WALL_DASH_LEVELS, wallDashBot } from "./bot";
export { canPlaceWall, legalWalls, pawnMoves } from "./moves";
export { initialState, isLegalAction, legalActions, play, routeOf } from "./rules";
export type { WallDashView } from "./search";
export * from "./types";

/** Catalog metadata for game 6. */
export const metadata = {
  id: 6,
  slug: "wall-dash",
  name: "Wall Dash",
  arch: "GT",
  minTouchPoints: 1,
  hasBot: true,
} as const;

const grid = createGridGame<WallDashState, WallDashAction>(wallDashSpec);

/** The core: grid-turn rules from the grid kit, a cheaper legality check, the search bot. */
export const core: GameCore<WallDashState, WallDashAction, WallDashView> = {
  ...grid,
  bot: wallDashBot,
  isLegal: isLegalAction,
};

export const wallDashCore = core;
export const wallDashMetadata = metadata;
export const meta = metadata;
