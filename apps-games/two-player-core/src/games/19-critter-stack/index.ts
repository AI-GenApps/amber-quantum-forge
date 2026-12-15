import { createStackCore } from "./factory";
import type { StackConfig } from "./types";

export { createStackBot, STACK_LEVELS } from "./bot";
export * from "./constants";
export { createStackCore } from "./factory";
export { HULL_IDS, HULLS } from "./hulls";
export { type Landing, landOn } from "./landing";
export { hullAt } from "./sequence";
export { platformOutline } from "./solver";
export * from "./types";

/** Game 19's config: critter skin, its own piece order. */
export const critterStackConfig: StackConfig = {
  id: "19-critter-stack",
  skin: "critters",
  seedSalt: 0x19c0ffee,
};

/** Critter Stack: take turns dropping pieces on a narrow platform; send one off and you lose. */
export const critterStackCore = createStackCore(critterStackConfig);

export const critterStackMeta = {
  id: 19,
  slug: "critter-stack",
  name: "Critter Stack",
  arch: "RP",
  minTouchPoints: 1,
  hasBot: true,
} as const;

export const core = critterStackCore;
export const meta = critterStackMeta;
