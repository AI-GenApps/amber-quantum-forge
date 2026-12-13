import { decodeMoves } from "../codec";
import { dayNumber, formatDate, parseDate } from "../dates";
import { CARD_BACKS, CARD_FACES, FREEZE_CAP, TABLE_THEMES } from "../economy";
import type { DailyKind, DailyResult } from "../progress/daily";
import type { DealStars, StarCount } from "../progress/stars";
import { totalStars, unlockedCosmetics } from "../progress/stars";
import type { StatsEntry, StatsMap } from "../progress/stats";
import { emptyStreak, medallionsFor, type StreakState } from "../progress/streak";
import { replay } from "../replay";
import { isValidSeed, optionsKey, parseOptionsKey, VARIANT_IDS, type VariantId } from "../types";
import { defaultSave, defaultSettings } from "./defaults";
import {
  asObject,
  isObject,
  readBool,
  readInt,
  readIntList,
  readOneOf,
  readPositive,
  readString,
} from "./fields";
import {
  DEAL_SOURCES,
  HINT_LEVELS,
  type SavedGame,
  type SavedGames,
  type SaveSettings,
  type SolitaireSave,
} from "./types";

const readSettings = (value: unknown, total: number): SaveSettings => {
  const input = asObject(value);
  const base = defaultSettings();
  const open = unlockedCosmetics(total);
  const ids = (list: readonly { id: string }[]): string[] => list.map((entry) => entry.id);
  return {
    sound: readBool(input.sound, base.sound),
    music: readBool(input.music, base.music),
    haptics: readBool(input.haptics, base.haptics),
    leftHanded: readBool(input.leftHanded, base.leftHanded),
    largeIndex: readBool(input.largeIndex, base.largeIndex),
    highContrast: readBool(input.highContrast, base.highContrast),
    reducedMotion: readBool(input.reducedMotion, base.reducedMotion),
    autoMove: readBool(input.autoMove, base.autoMove),
    autoComplete: readBool(input.autoComplete, base.autoComplete),
    showTimer: readBool(input.showTimer, base.showTimer),
    showScore: readBool(input.showScore, base.showScore),
    hintLevel: readOneOf(input.hintLevel, HINT_LEVELS, base.hintLevel),
    tableTheme: readOneOf(input.tableTheme, ids(open.tables), base.tableTheme),
    cardBack: readOneOf(input.cardBack, ids(open.backs), base.cardBack),
    cardFace: readOneOf(input.cardFace, ids(open.faces), base.cardFace),
    klondikeDraw: readOneOf(input.klondikeDraw, [1, 3] as const, base.klondikeDraw),
    spiderSuits: readOneOf(input.spiderSuits, [1, 2, 4] as const, base.spiderSuits),
    dealSource: readOneOf(input.dealSource, DEAL_SOURCES, base.dealSource),
    lastVariant: readOneOf(input.lastVariant, VARIANT_IDS, base.lastVariant),
  };
};

const readStatsEntry = (value: unknown): StatsEntry => {
  const row = asObject(value);
  const played = readInt(row.played, 0);
  const won = Math.min(readInt(row.won, 0), played);
  const bestStreak = readInt(row.bestStreak, 0);
  return {
    played,
    won,
    currentStreak: Math.min(readInt(row.currentStreak, 0), bestStreak),
    bestStreak,
    bestSeconds: readPositive(row.bestSeconds),
    fewestMoves: readPositive(row.fewestMoves),
    bestScore:
      typeof row.bestScore === "number" && Number.isFinite(row.bestScore) ? row.bestScore : null,
  };
};

const readStats = (value: unknown): StatsMap => {
  const out: Record<string, StatsEntry> = {};
  for (const [key, row] of Object.entries(asObject(value))) {
    if (parseOptionsKey(key) !== null) out[key] = readStatsEntry(row);
  }
  return out;
};

const readStars = (value: unknown): DealStars => {
  const out: Record<string, number> = {};
  for (const [id, stars] of Object.entries(asObject(value))) {
    const [key, seed] = id.split(":");
    if (parseOptionsKey(key ?? "") === null || !isValidSeed(Number(seed))) continue;
    const count = readInt(stars, 0, 1, 3);
    if (count > 0) out[id] = count;
  }
  return out;
};

const readStreak = (value: unknown): StreakState => {
  const input = asObject(value);
  const base = emptyStreak();
  const lastDay = readString(input.lastDay, "");
  const current = readInt(input.current, 0);
  const longest = Math.max(readInt(input.longest, 0), current);
  return {
    current,
    longest,
    lastDay: parseDate(lastDay) === null ? null : lastDay,
    freezes: Math.min(readInt(input.freezes, 0), FREEZE_CAP),
    freezeWeek:
      typeof input.freezeWeek === "number" && Number.isInteger(input.freezeWeek)
        ? input.freezeWeek
        : base.freezeWeek,
    medallions: [
      ...new Set([...readIntList(input.medallions, 1, 100000), ...medallionsFor(longest)]),
    ].sort((a, b) => a - b),
  };
};

const readDailyResults = (value: unknown): Record<string, DailyResult> => {
  const out: Record<string, DailyResult> = {};
  for (const [key, row] of Object.entries(asObject(value))) {
    const [date, variant] = key.split("|");
    const parsed = parseDate(date ?? "");
    if (parsed === null || formatDate(parsed) !== date) continue;
    if (!(VARIANT_IDS as readonly string[]).includes(variant ?? "")) continue;
    const input = asObject(row);
    const stars = readInt(input.stars, 0, 1, 3) as StarCount;
    if (stars === 0 || dayNumber(parsed) < 0) continue;
    out[key] = {
      stars,
      seconds: readPositive(input.seconds) ?? 0,
      moves: readPositive(input.moves) ?? 0,
      kind: readOneOf<DailyKind>(input.kind, ["daily", "archive"], "daily"),
    };
  }
  return out;
};

export const readSavedGame = (value: unknown, variant: VariantId): SavedGame | null => {
  const input = asObject(value);
  const key = readString(input.key, "");
  const options = parseOptionsKey(key);
  const seed = input.seed;
  const moves = readString(input.moves, "");
  if (options === null || options.variant !== variant || !isValidSeed(seed)) return null;
  if (!decodeMoves(moves).ok) return null;
  const played = replay({ options, seed }, moves);
  if (!played.ok || played.won) return null;
  const date = readString(input.dailyDate, "");
  return {
    key: optionsKey(options),
    seed,
    moves,
    seconds: readPositive(input.seconds) ?? 0,
    hints: readInt(input.hints, 0),
    undos: readInt(input.undos, 0),
    dailyDate: parseDate(date) === null ? null : date,
  };
};

const readGames = (value: unknown): SavedGames => {
  const input = asObject(value);
  return {
    klondike: readSavedGame(input.klondike, "klondike"),
    spider: readSavedGame(input.spider, "spider"),
    freecell: readSavedGame(input.freecell, "freecell"),
  };
};

export const validateSave = (data: unknown): SolitaireSave => {
  const input = asObject(data);
  const stars = readStars(input.stars);
  const daily = asObject(input.daily);
  return {
    settings: readSettings(input.settings, totalStars(stars)),
    stats: readStats(input.stats),
    stars,
    daily: { streak: readStreak(daily.streak), results: readDailyResults(daily.results) },
    games: readGames(input.games),
    celebratedStars: Math.min(readInt(input.celebratedStars, 0), totalStars(stars)),
    onboardingDone: readBool(input.onboardingDone, defaultSave().onboardingDone),
  };
};

export const parseSave = (data: unknown): SolitaireSave | null =>
  isObject(data) ? validateSave(data) : null;

export const COSMETIC_IDS = {
  tables: TABLE_THEMES.map((entry) => entry.id),
  backs: CARD_BACKS.map((entry) => entry.id),
  faces: CARD_FACES.map((entry) => entry.id),
};
