import { CHAMPION_COUNT, LEVEL_COUNT } from "./constants";
import { EMPTY_LOADOUT, MAX_BUILDING_LEVEL, MAX_TRACK_LEVEL } from "./loadout";
import type { Loadout } from "./types";

/** The numbers of `.agents/games/crowd-cannon/economy.md`. A test fails when the two disagree. */

export const TRACKS = ["fire", "hp", "crowd", "charge"] as const;
export type TrackId = (typeof TRACKS)[number];

/** Base cost and growth ratio of each cannon track; the cost of level n to n+1 is round5(base x ratio^n). */
export const TRACK_COST: Readonly<
  Record<TrackId, { readonly base: number; readonly ratio: number }>
> = {
  fire: { base: 50, ratio: 1.32 },
  hp: { base: 40, ratio: 1.34 },
  crowd: { base: 30, ratio: 1.3 },
  charge: { base: 45, ratio: 1.33 },
};

const round5 = (value: number): number => Math.round(value / 5) * 5;

/** Coins to take a track from level `from` to `from + 1` (0..9). */
export const trackCost = (track: TrackId, from: number): number => {
  if (!Number.isInteger(from) || from < 0 || from >= MAX_TRACK_LEVEL) {
    throw new RangeError(`track level ${from} cannot be upgraded`);
  }
  const { base, ratio } = TRACK_COST[track];
  return round5(base * ratio ** from);
};

export const BUILDINGS = [
  "forge",
  "muster",
  "spire",
  "wall",
  "mint",
  "chrono",
  "greenhouse",
  "beacon",
] as const;
export type BuildingId = (typeof BUILDINGS)[number];

/** Clear this level to unlock the building, and its base cost (level k costs base x [1,2,4,7,11][k-1]). */
export const BUILDING_INFO: Readonly<
  Record<BuildingId, { readonly unlock: number; readonly base: number }>
> = {
  forge: { unlock: 2, base: 80 },
  muster: { unlock: 4, base: 70 },
  spire: { unlock: 6, base: 90 },
  wall: { unlock: 8, base: 100 },
  mint: { unlock: 10, base: 80 },
  chrono: { unlock: 18, base: 60 },
  greenhouse: { unlock: 6, base: 60 },
  beacon: { unlock: 30, base: 110 },
};
const BUILDING_STEPS = [1, 2, 4, 7, 11] as const;

/** Coins for building level `to` (1..5). */
export const buildingCost = (id: BuildingId, to: number): number => {
  if (!Number.isInteger(to) || to < 1 || to > MAX_BUILDING_LEVEL) {
    throw new RangeError(`building level ${to} does not exist`);
  }
  return BUILDING_INFO[id].base * (BUILDING_STEPS[to - 1] as number);
};

/** Champions 1..5: the level to clear and the coin price. */
export const CHAMPION_INFO = [
  { name: "Kiln Golem", unlock: 3, coins: 0 },
  { name: "Lumen Weaver", unlock: 12, coins: 300 },
  { name: "Sunlance Knight", unlock: 20, coins: 600 },
  { name: "Hush Bell", unlock: 33, coins: 1000 },
  { name: "Gale Heron", unlock: 48, coins: 1500 },
] as const;

export const isBossLevel = (level: number): boolean => level % 15 === 0;

/** First-clear coins of a level at one star: 30 + 6L, doubled on bosses. */
export const baseCoins = (level: number): number => (30 + 6 * level) * (isBossLevel(level) ? 2 : 1);

/** Stars multiply the base payout: 1 star 100 %, 2 stars 125 %, 3 stars 150 %. */
const STAR_PERCENT = [0, 100, 125, 150] as const;

/** Coins before the Coin Mint for finishing a level with `stars` when the best so far was `previous`. */
export const rawCoins = (level: number, stars: number, previous: number): number => {
  if (stars <= 0) return 0;
  const base = baseCoins(level);
  if (previous <= 0) return Math.floor((base * (STAR_PERCENT[stars] as number)) / 100);
  if (stars > previous) {
    return Math.floor(
      (base * ((STAR_PERCENT[stars] as number) - (STAR_PERCENT[previous] as number))) / 100,
    );
  }
  return Math.floor((base * 40) / 100);
};

/** Coins earned by a finished run, with the Coin Mint bonus (+4 % per level). */
export const coinsFor = (level: number, stars: number, previous: number, mint: number): number =>
  Math.floor((rawCoins(level, stars, previous) * (100 + 4 * mint)) / 100);

/** Gems of a finished level: 1 for the first 3-star clear, +5 for the first clear of a world boss. */
export const gemsFor = (level: number, stars: number, previous: number): number =>
  (stars === 3 && previous < 3 ? 1 : 0) +
  (isBossLevel(level) && previous <= 0 && stars > 0 ? 5 : 0);

/** Daily coins: 100 + 20 x min(streak, 7), with Coin Mint (+4 % each) and Greenhouse (+15 % each) added together. */
export const dailyCoins = (streak: number, mint: number, greenhouse: number): number =>
  Math.floor(((100 + 20 * Math.min(streak, 7)) * (100 + 4 * mint + 15 * greenhouse)) / 100);

/** Daily gems: 1, +2 on every 7th streak day, +1 with a level 5 Greenhouse. */
export const dailyGems = (streak: number, greenhouse: number): number =>
  1 + (streak > 0 && streak % 7 === 0 ? 2 : 0) + (greenhouse >= MAX_BUILDING_LEVEL ? 1 : 0);

export const SKIN_GEMS = [0, 30, 60] as const;

/** The loadout the economy expects a player to bring to `level` (used by the difficulty solver). */
export const expectedLoadout = (level: number): Loadout => {
  const track =
    level <= 10 ? 0 : level <= 30 ? Math.ceil((level - 10) / 4) : 5 + Math.ceil((level - 30) / 10);
  const building = (id: BuildingId): number =>
    level <= 10
      ? 0
      : Math.max(
          0,
          Math.min(
            MAX_BUILDING_LEVEL,
            Math.floor((level - Math.max(10, BUILDING_INFO[id].unlock)) / 14),
          ),
        );
  let champion = 0;
  CHAMPION_INFO.forEach((info, i) => {
    if (info.unlock < level) champion = i + 1;
  });
  return {
    ...EMPTY_LOADOUT,
    fire: track,
    hp: track,
    crowd: track,
    charge: track,
    champion: Math.min(champion, CHAMPION_COUNT),
    forge: building("forge"),
    muster: building("muster"),
    spire: building("spire"),
    wall: building("wall"),
    chrono: building("chrono"),
    beacon: building("beacon"),
  };
};

/** Total coins of every sink, for the balance check. */
export const totalSinks = (): { tracks: number; champions: number; buildings: number } => {
  let tracks = 0;
  for (const id of TRACKS) for (let n = 0; n < MAX_TRACK_LEVEL; n += 1) tracks += trackCost(id, n);
  let buildings = 0;
  for (const id of BUILDINGS)
    for (let k = 1; k <= MAX_BUILDING_LEVEL; k += 1) buildings += buildingCost(id, k);
  const champions = CHAMPION_INFO.reduce((sum, c) => sum + c.coins, 0);
  return { tracks, champions, buildings };
};

export const FIRST_CLEAR_TOTAL = (stars: 1 | 3): number => {
  let sum = 0;
  for (let level = 1; level <= LEVEL_COUNT; level += 1) sum += rawCoins(level, stars, 0);
  return sum;
};
