import {
  fnv1a,
  parseSave,
  type SavedGame,
  type SolitaireSave,
  type StatsEntry,
  type StreakState,
  VARIANT_IDS,
  type VariantId,
} from "@web-games/solitaire-core";

/**
 * Merging two copies of a save (this device and the cloud).
 *
 * Everything that only ever grows is merged by max, min or union and never asks: statistics, stars,
 * daily results, the streak and the medallions. What cannot be merged without losing something is
 * the game in progress of a variant and the settings; those follow `prefer`. A game in progress
 * counts as a conflict only when both sides changed it differently since the last sync.
 */

export type Side = "local" | "server";

/** One fingerprint per variant of the game in progress at the last sync; null when there was none. */
export type BaseGames = Readonly<Record<VariantId, string | null>>;

export const gamePrint = (game: SavedGame | null): string | null =>
  game === null ? null : `${game.key}|${game.seed}|${game.moves}`;

const lower = (a: number | null, b: number | null): number | null =>
  a === null ? b : b === null ? a : Math.min(a, b);
const higher = (a: number | null, b: number | null): number | null =>
  a === null ? b : b === null ? a : Math.max(a, b);

const mergeEntry = (a: StatsEntry, b: StatsEntry): StatsEntry => {
  // The side that has played more knows the more recent streak.
  const newer = a.played >= b.played ? a : b;
  return {
    played: Math.max(a.played, b.played),
    won: Math.max(a.won, b.won),
    currentStreak: newer.currentStreak,
    bestStreak: Math.max(a.bestStreak, b.bestStreak),
    bestSeconds: lower(a.bestSeconds, b.bestSeconds),
    fewestMoves: lower(a.fewestMoves, b.fewestMoves),
    bestScore: higher(a.bestScore, b.bestScore),
  };
};

const mergeStats = (a: SolitaireSave["stats"], b: SolitaireSave["stats"]) => {
  const out: Record<string, StatsEntry> = { ...a };
  for (const [key, entry] of Object.entries(b)) {
    const mine = out[key];
    out[key] = mine === undefined ? entry : mergeEntry(mine, entry);
  }
  return out;
};

const mergeStars = (a: SolitaireSave["stars"], b: SolitaireSave["stars"]) => {
  const out: Record<string, number> = { ...a };
  for (const [id, stars] of Object.entries(b)) out[id] = Math.max(out[id] ?? 0, stars);
  return out;
};

/** A zero means unknown (an old save); otherwise the smaller value wins. */
const lowerKnown = (a: number, b: number): number =>
  a > 0 && b > 0 ? Math.min(a, b) : Math.max(a, b);

const mergeResults = (
  a: SolitaireSave["daily"]["results"],
  b: SolitaireSave["daily"]["results"],
) => {
  const out: Record<string, SolitaireSave["daily"]["results"][string]> = { ...a };
  for (const [key, row] of Object.entries(b)) {
    const mine = out[key];
    out[key] =
      mine === undefined
        ? row
        : {
            stars: Math.max(mine.stars, row.stars) as 1 | 2 | 3,
            seconds: lowerKnown(mine.seconds, row.seconds),
            moves: lowerKnown(mine.moves, row.moves),
            kind: mine.kind === "daily" || row.kind === "daily" ? "daily" : "archive",
          };
  }
  return out;
};

const mergeStreak = (a: StreakState, b: StreakState): StreakState => {
  const later = (x: StreakState, y: StreakState): boolean =>
    x.lastDay === y.lastDay ? x.current >= y.current : (x.lastDay ?? "") > (y.lastDay ?? "");
  const base = later(a, b) ? a : b;
  return {
    ...base,
    longest: Math.max(a.longest, b.longest),
    medallions: [...new Set([...a.medallions, ...b.medallions])].sort((x, y) => x - y),
  };
};

const isPrefix = (shorter: SavedGame, longer: SavedGame): boolean =>
  shorter.key === longer.key &&
  shorter.seed === longer.seed &&
  longer.moves.startsWith(shorter.moves);

interface GameChoice {
  readonly game: SavedGame | null;
  readonly conflict: boolean;
}

const pickGame = (
  local: SavedGame | null,
  server: SavedGame | null,
  base: string | null | undefined,
  prefer: Side,
): GameChoice => {
  const localPrint = gamePrint(local);
  const serverPrint = gamePrint(server);
  if (localPrint === serverPrint) return { game: local, conflict: false };
  if (base !== undefined) {
    if (localPrint === base) return { game: server, conflict: false };
    if (serverPrint === base) return { game: local, conflict: false };
  } else {
    if (local === null) return { game: server, conflict: false };
    if (server === null) return { game: local, conflict: false };
  }
  if (local !== null && server !== null) {
    if (isPrefix(local, server)) return { game: server, conflict: false };
    if (isPrefix(server, local)) return { game: local, conflict: false };
  }
  return { game: prefer === "local" ? local : server, conflict: true };
};

export interface MergeResult {
  readonly save: SolitaireSave;
  /** Variants whose game in progress differs on both sides; `prefer` decided them. */
  readonly conflicts: readonly VariantId[];
}

export const mergeSaves = (
  local: SolitaireSave,
  server: SolitaireSave,
  options: { readonly prefer: Side; readonly base?: BaseGames | null },
): MergeResult => {
  const { prefer } = options;
  const conflicts: VariantId[] = [];
  const games = {} as Record<VariantId, SavedGame | null>;
  for (const variant of VARIANT_IDS) {
    const choice = pickGame(
      local.games[variant],
      server.games[variant],
      options.base?.[variant],
      prefer,
    );
    games[variant] = choice.game;
    if (choice.conflict) conflicts.push(variant);
  }
  const chosen = prefer === "local" ? local : server;
  const merged: SolitaireSave = {
    settings: chosen.settings,
    stats: mergeStats(local.stats, server.stats),
    stars: mergeStars(local.stars, server.stars),
    daily: {
      streak: mergeStreak(local.daily.streak, server.daily.streak),
      results: mergeResults(local.daily.results, server.daily.results),
    },
    games,
    celebratedStars: Math.max(local.celebratedStars, server.celebratedStars),
    onboardingDone: local.onboardingDone || server.onboardingDone,
  };
  // The core validator repairs derived fields (unlocked cosmetics, medallions, clamps).
  return { save: parseSave(merged) ?? chosen, conflicts };
};

/** True when the save holds anything a player would be sorry to lose. */
export const hasProgress = (save: SolitaireSave): boolean =>
  Object.keys(save.stats).length > 0 ||
  Object.keys(save.stars).length > 0 ||
  Object.keys(save.daily.results).length > 0 ||
  save.daily.streak.longest > 0 ||
  VARIANT_IDS.some((variant) => save.games[variant] !== null);

const canonical = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (typeof value === "object" && value !== null) {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, item]) => item !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
};

/** A short fingerprint of a save; the play-time counter of a game in progress is left out. */
export const saveHash = (save: SolitaireSave): string => {
  const games: Record<string, unknown> = {};
  for (const variant of VARIANT_IDS) {
    const game = save.games[variant];
    games[variant] = game === null ? null : { ...game, seconds: 0 };
  }
  const text = canonical({ ...save, games });
  // Two differently seeded 32-bit hashes and the length: a clash would need all three to agree.
  return `${fnv1a(text).toString(36)}${fnv1a(`~${text}`).toString(36)}${text.length.toString(36)}`;
};

export const basePrints = (save: SolitaireSave): BaseGames => ({
  klondike: gamePrint(save.games.klondike),
  spider: gamePrint(save.games.spider),
  freecell: gamePrint(save.games.freecell),
});
