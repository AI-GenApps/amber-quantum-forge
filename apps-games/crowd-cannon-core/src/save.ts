import { isUtcDate, type SaveResult, type VersionedSave } from "@web-games/arcade-contract";
import { CHAMPION_COUNT, LEVEL_COUNT } from "./constants";
import { BUILDINGS, type BuildingId, TRACKS, type TrackId } from "./economy";
import { MAX_BUILDING_LEVEL, MAX_TRACK_LEVEL } from "./loadout";

/** Bump when the `Save` shape changes and add the step to {@link MIGRATIONS}. */
export const SAVE_VERSION = 1;

/** How many daily best scores a save keeps (the newest dates). */
export const MAX_DAILY_HISTORY = 30;

export interface Settings {
  readonly sound: boolean;
  readonly music: boolean;
  readonly haptics: boolean;
  readonly reducedMotion: boolean;
}

/** The player's whole progress (`economy.md`, "Save shape"). Plain JSON. */
export interface Save extends VersionedSave {
  readonly coins: number;
  readonly gems: number;
  /** Best stars per level (0 = not cleared), index = level - 1. */
  readonly stars: readonly number[];
  readonly bestScore: readonly number[];
  readonly tracks: Readonly<Record<TrackId, number>>;
  readonly buildings: Readonly<Record<BuildingId, number>>;
  /** Owned champions, index = champion - 1. */
  readonly champions: readonly boolean[];
  /** 0 = none, else 1..5. */
  readonly equippedChampion: number;
  readonly skin: number;
  readonly skins: readonly boolean[];
  readonly dailyStreak: number;
  /** UTC date of the last completed daily, or "". */
  readonly lastDailyDate: string;
  readonly dailyBestByDate: Readonly<Record<string, number>>;
  readonly settings: Settings;
}

const MAX_NUMBER = 1_000_000_000;
const SKIN_COUNT = 3;

export const emptySave = (): Save => ({
  version: SAVE_VERSION,
  coins: 0,
  gems: 0,
  stars: Array.from({ length: LEVEL_COUNT }, () => 0),
  bestScore: Array.from({ length: LEVEL_COUNT }, () => 0),
  tracks: { fire: 0, hp: 0, crowd: 0, charge: 0 },
  buildings: {
    forge: 0,
    muster: 0,
    spire: 0,
    wall: 0,
    mint: 0,
    chrono: 0,
    greenhouse: 0,
    beacon: 0,
  },
  champions: Array.from({ length: CHAMPION_COUNT }, () => false),
  equippedChampion: 0,
  skin: 0,
  skins: [true, false, false],
  dailyStreak: 0,
  lastDailyDate: "",
  dailyBestByDate: {},
  settings: { sound: true, music: true, haptics: true, reducedMotion: false },
});

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const count = (value: unknown, max = MAX_NUMBER): number | null =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max ? value : null;

const list = <T>(
  value: unknown,
  length: number,
  parse: (item: unknown) => T | null,
): T[] | null => {
  if (!Array.isArray(value) || value.length !== length) return null;
  const out: T[] = [];
  for (const item of value) {
    const parsed = parse(item);
    if (parsed === null) return null;
    out.push(parsed);
  }
  return out;
};

const bool = (value: unknown): boolean | null => (typeof value === "boolean" ? value : null);

const record = <K extends string>(
  value: unknown,
  keys: readonly K[],
  max: number,
): Record<K, number> | null => {
  if (!isObject(value)) return null;
  const out = {} as Record<K, number>;
  for (const key of keys) {
    const n = count(value[key], max);
    if (n === null) return null;
    out[key] = n;
  }
  return out;
};

const parseSettings = (value: unknown): Settings | null => {
  if (!isObject(value)) return null;
  const sound = bool(value.sound);
  const music = bool(value.music);
  const haptics = bool(value.haptics);
  const reducedMotion = bool(value.reducedMotion);
  if (sound === null || music === null || haptics === null || reducedMotion === null) return null;
  return { sound, music, haptics, reducedMotion };
};

const parseHistory = (value: unknown): Record<string, number> | null => {
  if (!isObject(value)) return null;
  const entries = Object.entries(value);
  if (entries.length > MAX_DAILY_HISTORY) return null;
  const out: Record<string, number> = {};
  for (const [date, score] of entries) {
    const n = count(score);
    if (!isUtcDate(date) || n === null) return null;
    out[date] = n;
  }
  return out;
};

/**
 * Migrations by the version they start from; each returns the shape of the next version. Empty
 * while the schema is at version 1 (see `migrateSave`, which is tested with synthetic steps).
 */
export const MIGRATIONS: Readonly<Record<number, (old: Record<string, unknown>) => unknown>> = {};

/** Brings `input` (a save of any older version) up to `target` with the given steps. */
export const migrateSave = (
  input: Record<string, unknown>,
  migrations: Readonly<Record<number, (old: Record<string, unknown>) => unknown>>,
  target: number,
): SaveResult<Record<string, unknown>> => {
  let current: unknown = input;
  let version = input.version;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) {
    return { ok: false, error: "unsupported save version" };
  }
  if (version > target) return { ok: false, error: "save is from a newer version" };
  while (version < target) {
    const migrate = migrations[version];
    if (migrate === undefined) return { ok: false, error: `no migration from version ${version}` };
    current = migrate(current as Record<string, unknown>);
    if (!isObject(current)) return { ok: false, error: "migration produced a non-object" };
    version += 1;
  }
  return { ok: true, value: current as Record<string, unknown> };
};

/** Checks (and migrates) untrusted data from storage or the cloud. Never throws. */
export const validateSave = (input: unknown): SaveResult<Save> => {
  if (!isObject(input)) return { ok: false, error: "save must be an object" };
  const migrated = migrateSave(input, MIGRATIONS, SAVE_VERSION);
  if (!migrated.ok) return migrated;
  const s = migrated.value;
  const coins = count(s.coins);
  const gems = count(s.gems);
  if (coins === null || gems === null) return { ok: false, error: "coins and gems must be counts" };
  const stars = list(s.stars, LEVEL_COUNT, (v) => count(v, 3));
  if (stars === null) return { ok: false, error: `stars must list ${LEVEL_COUNT} values 0..3` };
  const bestScore = list(s.bestScore, LEVEL_COUNT, (v) => count(v));
  if (bestScore === null) return { ok: false, error: `bestScore must list ${LEVEL_COUNT} counts` };
  const tracks = record(s.tracks, TRACKS, MAX_TRACK_LEVEL);
  if (tracks === null) return { ok: false, error: "tracks are invalid" };
  const buildings = record(s.buildings, BUILDINGS, MAX_BUILDING_LEVEL);
  if (buildings === null) return { ok: false, error: "buildings are invalid" };
  const champions = list(s.champions, CHAMPION_COUNT, bool);
  if (champions === null) return { ok: false, error: "champions are invalid" };
  const equippedChampion = count(s.equippedChampion, CHAMPION_COUNT);
  if (equippedChampion === null || (equippedChampion > 0 && !champions[equippedChampion - 1])) {
    return { ok: false, error: "the equipped champion is not owned" };
  }
  const skins = list(s.skins, SKIN_COUNT, bool);
  const skin = count(s.skin, SKIN_COUNT - 1);
  if (skins === null || skins[0] !== true || skin === null || !skins[skin]) {
    return { ok: false, error: "skins are invalid" };
  }
  const dailyStreak = count(s.dailyStreak, 100_000);
  const { lastDailyDate } = s;
  if (dailyStreak === null || (lastDailyDate !== "" && !isUtcDate(lastDailyDate))) {
    return { ok: false, error: "daily record is invalid" };
  }
  const dailyBestByDate = parseHistory(s.dailyBestByDate);
  if (dailyBestByDate === null) return { ok: false, error: "daily history is invalid" };
  const settings = parseSettings(s.settings);
  if (settings === null) return { ok: false, error: "settings are invalid" };
  return {
    ok: true,
    value: {
      version: SAVE_VERSION,
      coins,
      gems,
      stars,
      bestScore,
      tracks,
      buildings,
      champions,
      equippedChampion,
      skin,
      skins,
      dailyStreak,
      lastDailyDate: lastDailyDate as string,
      dailyBestByDate,
      settings,
    },
  };
};
