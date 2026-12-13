import {
  core,
  emptySave,
  type Save,
  TOP_TIER,
  UNDO_LIMIT,
  validateSave,
} from "@web-games/element-forge-core";

export const APP_SAVE_VERSION = 1;

/** A game in progress, stored as its seed and standing moves: replaying them rebuilds the board. */
export interface SavedRun {
  readonly seed: number;
  /** `core.encodeMoves` output, one character per swipe. */
  readonly moves: string;
  readonly undosLeft: number;
}

export type DailyStatus = "playing" | "finished" | "gave-up";

/** The one attempt at a day's board. `date` is a UTC `YYYY-MM-DD`. */
export interface DailyRecord {
  readonly date: string;
  readonly run: SavedRun;
  readonly status: DailyStatus;
  readonly score: number;
  readonly tier: number;
  readonly moveCount: number;
}

export interface Streak {
  /** UTC date of the last daily that was played to its end. */
  readonly last: string | null;
  readonly count: number;
  readonly best: number;
}

export interface Stats {
  readonly moves: number;
  readonly merges: number;
  readonly wins: number;
  readonly dailiesPlayed: number;
  readonly dailyBest: number;
}

/** Everything the app keeps on the device. `profile` is the core save that cloud sync will share. */
export interface AppSave {
  readonly version: typeof APP_SAVE_VERSION;
  readonly profile: Save;
  readonly stats: Stats;
  readonly classic: SavedRun | null;
  readonly daily: DailyRecord | null;
  readonly streak: Streak;
  readonly onboarded: boolean;
}

export const emptyStats = (): Stats => ({
  moves: 0,
  merges: 0,
  wins: 0,
  dailiesPlayed: 0,
  dailyBest: 0,
});

export const emptyAppSave = (): AppSave => ({
  version: APP_SAVE_VERSION,
  profile: emptySave(),
  stats: emptyStats(),
  classic: null,
  daily: null,
  streak: { last: null, count: 0, best: 0 },
  onboarded: false,
});

type Raw = Record<string, unknown>;

const isRecord = (value: unknown): value is Raw =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const count = (value: unknown, max = Number.MAX_SAFE_INTEGER): number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max ? value : 0;

const isDate = (value: unknown): value is string =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);

/** A stored run, or null when it is malformed or does not replay (a damaged save never crashes). */
export const parseRun = (value: unknown): SavedRun | null => {
  if (!isRecord(value)) return null;
  const { seed, moves, undosLeft } = value;
  if (typeof seed !== "number" || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
    return null;
  }
  if (typeof moves !== "string") return null;
  if (typeof undosLeft !== "number" || !Number.isInteger(undosLeft)) return null;
  if (undosLeft < 0 || undosLeft > UNDO_LIMIT) return null;
  const decoded = core.decodeMoves(moves);
  if (!decoded.ok) return null;
  const replay = core.replay(seed, decoded.moves);
  return replay.valid ? { seed, moves, undosLeft } : null;
};

const parseDaily = (value: unknown): DailyRecord | null => {
  if (!isRecord(value)) return null;
  const run = parseRun(value.run);
  const { date, status } = value;
  if (!run || !isDate(date)) return null;
  if (status !== "playing" && status !== "finished" && status !== "gave-up") return null;
  return {
    date,
    run,
    status,
    score: count(value.score),
    tier: count(value.tier, TOP_TIER),
    moveCount: count(value.moveCount),
  };
};

const parseStats = (value: unknown): Stats => {
  const raw = isRecord(value) ? value : {};
  return {
    moves: count(raw.moves),
    merges: count(raw.merges),
    wins: count(raw.wins),
    dailiesPlayed: count(raw.dailiesPlayed),
    dailyBest: count(raw.dailyBest),
  };
};

const parseStreak = (value: unknown): Streak => {
  const raw = isRecord(value) ? value : {};
  const countValue = count(raw.count);
  return {
    last: isDate(raw.last) ? raw.last : null,
    count: countValue,
    best: Math.max(count(raw.best), countValue),
  };
};

/** Checks untrusted stored data; null makes the kit store back it up and start fresh. */
export const parseAppSave = (data: unknown): AppSave | null => {
  if (!isRecord(data)) return null;
  const profile = validateSave(data.profile);
  if (!profile.ok) return null;
  return {
    version: APP_SAVE_VERSION,
    profile: profile.value,
    stats: parseStats(data.stats),
    classic: parseRun(data.classic),
    daily: parseDaily(data.daily),
    streak: parseStreak(data.streak),
    onboarded: data.onboarded === true,
  };
};
