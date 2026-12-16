import { createStackCore, type StackConfig } from "../19-critter-stack";

export * from "../19-critter-stack";

/** Game 99's config: the same engine and numbers as game 19, soft blobs, its own piece order. */
export const wobbleStackConfig: StackConfig = {
  id: "99-wobble-stack",
  skin: "blobs",
  seedSalt: 0x99b10b5,
};

/** Wobble Stack: Critter Stack's rules and bot with a plain blob skin and a different deal. */
export const wobbleStackCore = createStackCore(wobbleStackConfig);

export const wobbleStackMeta = {
  id: 99,
  slug: "wobble-stack",
  name: "Wobble Stack",
  arch: "RP",
  minTouchPoints: 1,
  hasBot: true,
} as const;

export const core = wobbleStackCore;
export const meta = wobbleStackMeta;
