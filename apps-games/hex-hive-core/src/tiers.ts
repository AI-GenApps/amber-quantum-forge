/**
 * Tiers of the hive. A tile holds a tier from 1 (pollen) up; two equal tiles merge into the next
 * one. A tier is worth `2 ** tier` units, which is what a merge conserves: the units on the board
 * always equal the units of every tile ever spawned.
 */
export const TIER_NAMES = [
  "Pollen",
  "Nectar",
  "Wax",
  "Honey",
  "Comb",
  "Larva",
  "Worker",
  "Drone",
  "Royal jelly",
  "Queen",
  "Swarm",
  "Hive",
  "Apiary",
  "Golden hive",
] as const;

/** The highest tier; two tiles of it no longer merge. */
export const MAX_TIER = TIER_NAMES.length;
/** Reaching this tier (the queen) wins the hive; play goes on afterwards. */
export const WIN_TIER = 10;
/** A new tile is a tier-2 tile once in this many spawns, else a tier-1 tile. */
export const SPAWN_TIER_TWO_ONE_IN = 10;
/** Tiles on a fresh board. */
export const START_TILES = 3;

export const tierValue = (tier: number): number => 2 ** tier;

/** The display name of a tier (1-based); "" for anything that is not a tile tier. */
export const tierName = (tier: number): string =>
  Number.isInteger(tier) && tier >= 1 && tier <= MAX_TIER ? (TIER_NAMES[tier - 1] ?? "") : "";
