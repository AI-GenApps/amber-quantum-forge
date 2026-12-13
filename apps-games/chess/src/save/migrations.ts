import { medallionsFor } from "@web-games/chess-core";
import type { Migration, StorageAdapter } from "@web-games/kit";
import { asObject, isObject, readBool, readInt, readString } from "./fields";
import { defaultTraining } from "./training-types";
import { SAVE_KEY, SAVE_VERSION } from "./types";

export const LEGACY_BACKUP_SUFFIX = ".v0";

export interface SaveV0 {
  rating?: number;
  gamesPlayed?: number;
  puzzleStars?: Record<string, number>;
  streak?: number;
  lastDaily?: string;
  boardTheme?: string;
  soundOn?: boolean;
  seenIntro?: boolean;
}

export const migrateV0ToV1: Migration = (data) => {
  if (!isObject(data)) throw new TypeError("v0 save is not an object");
  const rating = readInt(data.rating, 800, 100, 4000);
  const streak = readInt(data.streak, 0);
  const puzzles: Record<string, unknown> = {};
  for (const [id, stars] of Object.entries(asObject(data.puzzleStars))) {
    puzzles[id] = { stars, bestSeconds: null, attempts: 1, wrongMoves: 0 };
  }
  const lastDaily = readString(data.lastDaily, "");
  return {
    settings: {
      sound: readBool(data.soundOn, true),
      boardTheme: readString(data.boardTheme, ""),
    },
    rating: { rating, ratedGames: readInt(data.gamesPlayed, 0), peak: rating },
    puzzles,
    daily: {
      streak: {
        current: streak,
        longest: streak,
        lastDay: lastDaily === "" ? null : lastDaily,
        medallions: medallionsFor(streak),
      },
    },
    onboardingDone: readBool(data.seenIntro, false),
  };
};

export const migrateV1ToV2: Migration = (data) => {
  if (!isObject(data)) throw new TypeError("v1 save is not an object");
  const game = data.game;
  return {
    ...data,
    settings: { ...asObject(data.settings), flipBoard: true },
    game: isObject(game) ? { ...game, clock: null, faceToFace: false } : null,
  };
};

/** The old face-to-face flag becomes "do not flip after each turn" for Pass and Play. */
const upgradeGameV3 = (game: Record<string, unknown>): Record<string, unknown> =>
  game.mode === "pass" ? { ...game, flipAfterTurn: game.faceToFace !== true } : game;

export const migrateV2ToV3: Migration = (data) => {
  if (!isObject(data)) throw new TypeError("v2 save is not an object");
  const game = data.game;
  return {
    ...data,
    settings: { showEvalBar: false, ...asObject(data.settings) },
    crowns: data.crowns ?? {},
    lastGameConfig: data.lastGameConfig ?? null,
    training: data.training ?? defaultTraining(),
    game: isObject(game) ? upgradeGameV3(game) : null,
  };
};

export const MIGRATIONS: Readonly<Record<number, Migration>> = {
  0: migrateV0ToV1,
  1: migrateV1ToV2,
  2: migrateV2ToV3,
};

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

const upgradeLegacy = (raw: string): string | null => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(parsed)) return null;
  const enveloped = "v" in parsed;
  if (enveloped ? parsed.v !== 0 : !isObject(parsed.puzzleStars)) return null;
  try {
    const data = migrateSaveData(enveloped ? parsed.data : parsed, 0);
    return JSON.stringify({ v: SAVE_VERSION, data });
  } catch {
    return null;
  }
};

export const withLegacySave = (
  adapter: StorageAdapter,
  key: string = SAVE_KEY,
): StorageAdapter => ({
  name: adapter.name,
  set: (k, value) => adapter.set(k, value),
  remove: (k) => adapter.remove(k),
  async get(k) {
    const raw = await adapter.get(k);
    if (k !== key || raw === null) return raw;
    const upgraded = upgradeLegacy(raw);
    if (upgraded === null) return raw;
    await adapter
      .set(`${key}${LEGACY_BACKUP_SUFFIX}`, raw)
      .then(() => adapter.set(key, upgraded))
      .catch(() => undefined);
    return upgraded;
  },
});
