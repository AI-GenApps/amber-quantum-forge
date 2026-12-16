import { isUtcDate } from "@web-games/arcade-contract";
import { LEVEL_COUNT } from "./constants";
import {
  BUILDING_INFO,
  type BuildingId,
  buildingCost,
  CHAMPION_INFO,
  coinsFor,
  dailyCoins,
  dailyGems,
  gemsFor,
  SKIN_GEMS,
  type TrackId,
  trackCost,
} from "./economy";
import { EMPTY_LOADOUT, MAX_BUILDING_LEVEL, MAX_TRACK_LEVEL } from "./loadout";
import { MAX_DAILY_HISTORY, type Save } from "./save";
import type { Loadout } from "./types";

/** The outcome of a purchase: the new save or the reason it was refused. */
export type Purchase =
  | { readonly ok: true; readonly save: Save }
  | { readonly ok: false; readonly error: string };

const refuse = (error: string): Purchase => ({ ok: false, error });

/** Level n is open when level n-1 has been cleared (level 1 always). */
export const isLevelUnlocked = (save: Save, level: number): boolean =>
  Number.isInteger(level) &&
  level >= 1 &&
  level <= LEVEL_COUNT &&
  (level === 1 || (save.stars[level - 2] as number) > 0);

/** The furthest cleared level (0 when none): buildings and champions unlock from it. */
export const highestCleared = (save: Save): number => {
  let best = 0;
  save.stars.forEach((stars, i) => {
    if (stars > 0) best = i + 1;
  });
  return best;
};

export const totalStars = (save: Save): number => save.stars.reduce((sum, s) => sum + s, 0);

/** The loadout the campaign brings into a level: tracks, buildings and the equipped champion. */
export const loadoutOf = (save: Save): Loadout => ({
  ...EMPTY_LOADOUT,
  ...save.tracks,
  champion: save.equippedChampion,
  forge: save.buildings.forge,
  muster: save.buildings.muster,
  spire: save.buildings.spire,
  wall: save.buildings.wall,
  chrono: save.buildings.chrono,
  beacon: save.buildings.beacon,
});

/** Records a finished campaign run (a loss changes nothing): stars, best score, coins and gems. */
export const completeLevel = (save: Save, level: number, stars: number, score: number): Save => {
  if (!Number.isInteger(level) || level < 1 || level > LEVEL_COUNT || stars < 1 || stars > 3)
    return save;
  const previous = save.stars[level - 1] as number;
  const coins = coinsFor(level, stars, previous, save.buildings.mint);
  const gems = gemsFor(level, stars, previous);
  const nextStars = save.stars.slice();
  nextStars[level - 1] = Math.max(previous, stars);
  const nextScores = save.bestScore.slice();
  nextScores[level - 1] = Math.max(save.bestScore[level - 1] as number, score);
  return {
    ...save,
    coins: save.coins + coins,
    gems: save.gems + gems,
    stars: nextStars,
    bestScore: nextScores,
  };
};

/** Days since 1970-01-01 of a `YYYY-MM-DD` date, in integer arithmetic (proleptic Gregorian). */
export const dayNumber = (date: string): number => {
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146_097 + doe - 719_468;
};

/** The streak a win on UTC `date` would have: kept on the same day, +1 on the next day, otherwise a fresh 1. */
const streakOn = (save: Save, date: string): number => {
  if (save.lastDailyDate === date) return save.dailyStreak;
  const nextDay =
    save.lastDailyDate !== "" && dayNumber(date) - dayNumber(save.lastDailyDate) === 1;
  return nextDay ? save.dailyStreak + 1 : 1;
};

/**
 * What the first win of UTC `date` pays with the save as it is now. Used for the "win reward" shown
 * before the try, so it follows the same streak rules as `completeDaily` (a missed day resets to 1).
 */
export const dailyReward = (save: Save, date: string): { coins: number; gems: number } => {
  const streak = streakOn(save, date);
  return {
    coins: dailyCoins(streak, save.buildings.mint, save.buildings.greenhouse),
    gems: dailyGems(streak, save.buildings.greenhouse),
  };
};

/**
 * Records a won daily of UTC `date`: the first win of a day pays coins and gems and moves the streak
 * (a missed day resets it to 1); a later win the same day only raises the day's best score.
 */
export const completeDaily = (save: Save, date: string, score: number): Save => {
  if (!isUtcDate(date) || !Number.isInteger(score) || score < 0) return save;
  const sameDay = save.lastDailyDate === date;
  const streak = streakOn(save, date);
  const history = {
    ...save.dailyBestByDate,
    [date]: Math.max(save.dailyBestByDate[date] ?? 0, score),
  };
  const kept = Object.keys(history).sort().slice(-MAX_DAILY_HISTORY);
  const dailyBestByDate: Record<string, number> = {};
  for (const key of kept) dailyBestByDate[key] = history[key] as number;
  return {
    ...save,
    coins: sameDay
      ? save.coins
      : save.coins + dailyCoins(streak, save.buildings.mint, save.buildings.greenhouse),
    gems: sameDay ? save.gems : save.gems + dailyGems(streak, save.buildings.greenhouse),
    dailyStreak: streak,
    lastDailyDate: sameDay ? save.lastDailyDate : date,
    dailyBestByDate,
  };
};

export const buyTrack = (save: Save, track: TrackId): Purchase => {
  const level = save.tracks[track];
  if (level >= MAX_TRACK_LEVEL) return refuse("track is at its maximum");
  const cost = trackCost(track, level);
  if (save.coins < cost) return refuse("not enough coins");
  return {
    ok: true,
    save: { ...save, coins: save.coins - cost, tracks: { ...save.tracks, [track]: level + 1 } },
  };
};

export const buyBuilding = (save: Save, id: BuildingId): Purchase => {
  const level = save.buildings[id];
  if (level >= MAX_BUILDING_LEVEL) return refuse("building is at its maximum");
  if (highestCleared(save) < BUILDING_INFO[id].unlock) return refuse("building is not unlocked");
  const cost = buildingCost(id, level + 1);
  if (save.coins < cost) return refuse("not enough coins");
  return {
    ok: true,
    save: { ...save, coins: save.coins - cost, buildings: { ...save.buildings, [id]: level + 1 } },
  };
};

/** Buys champion 1..5: its level must be cleared and it must cost coins you have. */
export const buyChampion = (save: Save, champion: number): Purchase => {
  const info = CHAMPION_INFO[champion - 1];
  if (info === undefined) return refuse("no such champion");
  if (save.champions[champion - 1]) return refuse("champion already owned");
  if (highestCleared(save) < info.unlock) return refuse("champion is not unlocked");
  if (save.coins < info.coins) return refuse("not enough coins");
  const champions = save.champions.slice();
  champions[champion - 1] = true;
  return {
    ok: true,
    save: {
      ...save,
      coins: save.coins - info.coins,
      champions,
      equippedChampion: save.equippedChampion === 0 ? champion : save.equippedChampion,
    },
  };
};

export const equipChampion = (save: Save, champion: number): Purchase =>
  champion === 0 || save.champions[champion - 1] === true
    ? { ok: true, save: { ...save, equippedChampion: champion } }
    : refuse("champion is not owned");

export const buySkin = (save: Save, skin: number): Purchase => {
  const gems = SKIN_GEMS[skin];
  if (gems === undefined) return refuse("no such skin");
  if (save.skins[skin]) return refuse("skin already owned");
  if (save.gems < gems) return refuse("not enough gems");
  const skins = save.skins.slice();
  skins[skin] = true;
  return { ok: true, save: { ...save, gems: save.gems - gems, skins } };
};

export const equipSkin = (save: Save, skin: number): Purchase =>
  save.skins[skin] === true ? { ok: true, save: { ...save, skin } } : refuse("skin is not owned");

/** The cheapest next upgrade (a track or an open building) the player can afford, or null. */
export const nextBestUpgrade = (
  save: Save,
): { readonly kind: "track" | "building"; readonly id: string; readonly cost: number } | null => {
  let best: { kind: "track" | "building"; id: string; cost: number } | null = null;
  for (const track of ["fire", "hp", "crowd", "charge"] as const) {
    const level = save.tracks[track];
    if (level >= MAX_TRACK_LEVEL) continue;
    const cost = trackCost(track, level);
    if (best === null || cost < best.cost) best = { kind: "track", id: track, cost };
  }
  for (const id of Object.keys(BUILDING_INFO) as BuildingId[]) {
    const level = save.buildings[id];
    if (level >= MAX_BUILDING_LEVEL || highestCleared(save) < BUILDING_INFO[id].unlock) continue;
    const cost = buildingCost(id, level + 1);
    if (best === null || cost < best.cost) best = { kind: "building", id, cost };
  }
  return best;
};

/** The union of two saves: the best of every number, so syncing never loses progress. */
export const mergeSaves = (a: Save, b: Save): Save => {
  const max = (x: number, y: number): number => Math.max(x, y);
  const later = a.lastDailyDate >= b.lastDailyDate ? a : b;
  const history: Record<string, number> = { ...a.dailyBestByDate };
  for (const [date, score] of Object.entries(b.dailyBestByDate))
    history[date] = max(history[date] ?? 0, score);
  const dailyBestByDate: Record<string, number> = {};
  for (const key of Object.keys(history).sort().slice(-MAX_DAILY_HISTORY))
    dailyBestByDate[key] = history[key] as number;
  const champions = a.champions.map((owned, i) => owned || (b.champions[i] as boolean));
  const skins = a.skins.map((owned, i) => owned || (b.skins[i] as boolean));
  const equipped = a.equippedChampion || b.equippedChampion;
  return {
    ...later,
    coins: max(a.coins, b.coins),
    gems: max(a.gems, b.gems),
    stars: a.stars.map((s, i) => max(s, b.stars[i] as number)),
    bestScore: a.bestScore.map((s, i) => max(s, b.bestScore[i] as number)),
    tracks: {
      fire: max(a.tracks.fire, b.tracks.fire),
      hp: max(a.tracks.hp, b.tracks.hp),
      crowd: max(a.tracks.crowd, b.tracks.crowd),
      charge: max(a.tracks.charge, b.tracks.charge),
    },
    buildings: {
      forge: max(a.buildings.forge, b.buildings.forge),
      muster: max(a.buildings.muster, b.buildings.muster),
      spire: max(a.buildings.spire, b.buildings.spire),
      wall: max(a.buildings.wall, b.buildings.wall),
      mint: max(a.buildings.mint, b.buildings.mint),
      chrono: max(a.buildings.chrono, b.buildings.chrono),
      greenhouse: max(a.buildings.greenhouse, b.buildings.greenhouse),
      beacon: max(a.buildings.beacon, b.buildings.beacon),
    },
    champions,
    equippedChampion: champions[equipped - 1] ? equipped : 0,
    skins,
    skin: skins[later.skin] ? later.skin : 0,
    dailyStreak: later.dailyStreak,
    lastDailyDate: later.lastDailyDate,
    dailyBestByDate,
  };
};
