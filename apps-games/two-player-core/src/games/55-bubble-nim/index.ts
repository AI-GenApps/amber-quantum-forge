import { createGridGame } from "../../kits/grid";
import type { GameCore } from "../../match/types";
import { type NimView, nimBot } from "./bot";
import { type NimAction, type NimState, nimSpec } from "./rules";

export { type NimView, nimBot } from "./bot";
export type { NimAction, NimState } from "./rules";
export { isWinning } from "./solver";

/** Catalog metadata for game 55. */
export const metadata = {
  id: 55,
  slug: "bubble-nim",
  name: "Bubble Nim",
  arch: "GT",
  minTouchPoints: 1,
  hasBot: true,
} as const;

const grid = createGridGame<NimState, NimAction>(nimSpec);

/** The core: grid-turn rules from the grid kit, the bot being the exact misere solver. */
export const core: GameCore<NimState, NimAction, NimView> = { ...grid, bot: nimBot };

export const bubbleNimCore = core;
export const bubbleNimMetadata = metadata;
