import { defaultOptions, optionsKey, VARIANT_IDS, type VariantId } from "../types";
import { asObject, isObject, readInt, readPositive } from "./fields";
import { SAVE_VERSION } from "./types";

export type Migration = (data: unknown) => unknown;

export const migrateV1ToV2: Migration = (data) => {
  if (!isObject(data)) throw new TypeError("v1 save is not an object");
  const oldStats = asObject(data.stats);
  const stats: Record<string, unknown> = {};
  for (const variant of VARIANT_IDS as readonly VariantId[]) {
    const row = asObject(oldStats[variant]);
    if (Object.keys(row).length === 0) continue;
    stats[optionsKey(defaultOptions(variant))] = {
      played: readInt(row.played, 0),
      won: readInt(row.won, 0),
      currentStreak: readInt(row.streak, 0),
      bestStreak: readInt(row.bestStreak, 0),
      bestSeconds: readPositive(row.bestSeconds),
      fewestMoves: readPositive(row.bestMoves),
      bestScore: typeof row.bestScore === "number" ? row.bestScore : null,
    };
  }
  const oldDaily = asObject(asObject(data.daily).streak);
  const current = readInt(oldDaily.current, 0);
  return {
    ...data,
    stats,
    stars: {},
    daily: {
      streak: {
        current,
        longest: readInt(oldDaily.longest, current),
        lastDay: typeof oldDaily.lastDay === "string" ? oldDaily.lastDay : null,
        freezes: 0,
        freezeWeek: null,
        medallions: [],
      },
      results: {},
    },
    celebratedStars: 0,
  };
};

export const MIGRATIONS: Readonly<Record<number, Migration>> = { 1: migrateV1ToV2 };

export const migrateSaveData = (
  data: unknown,
  from: number,
  to: number = SAVE_VERSION,
): unknown => {
  let current = data;
  for (let version = from; version < to; version++) {
    const step = MIGRATIONS[version];
    if (!step) throw new RangeError(`no migration from v${version}`);
    current = step(current);
  }
  return current;
};
