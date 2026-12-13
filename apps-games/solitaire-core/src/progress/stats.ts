import { type GameOptions, optionsKey, type VariantId } from "../types";

export interface StatsEntry {
  readonly played: number;
  readonly won: number;
  readonly currentStreak: number;
  readonly bestStreak: number;
  readonly bestSeconds: number | null;
  readonly fewestMoves: number | null;
  readonly bestScore: number | null;
}

export type StatsMap = Readonly<Record<string, StatsEntry>>;

export interface FinishedGame {
  readonly options: GameOptions;
  readonly won: boolean;
  readonly seconds: number;
  readonly moves: number;
  readonly score: number;
}

export const emptyStats = (): StatsEntry => ({
  played: 0,
  won: 0,
  currentStreak: 0,
  bestStreak: 0,
  bestSeconds: null,
  fewestMoves: null,
  bestScore: null,
});

const better = (before: number | null, value: number, lowerIsBetter: boolean): number => {
  if (before === null) return value;
  return lowerIsBetter ? Math.min(before, value) : Math.max(before, value);
};

const positive = (value: number): boolean => Number.isFinite(value) && value > 0;

export const recordGame = (stats: StatsMap, game: FinishedGame): StatsMap => {
  const key = optionsKey(game.options);
  const before = stats[key] ?? emptyStats();
  if (!game.won) {
    return { ...stats, [key]: { ...before, played: before.played + 1, currentStreak: 0 } };
  }
  const currentStreak = before.currentStreak + 1;
  return {
    ...stats,
    [key]: {
      played: before.played + 1,
      won: before.won + 1,
      currentStreak,
      bestStreak: Math.max(before.bestStreak, currentStreak),
      bestSeconds: positive(game.seconds)
        ? better(before.bestSeconds, game.seconds, true)
        : before.bestSeconds,
      fewestMoves: positive(game.moves)
        ? better(before.fewestMoves, game.moves, true)
        : before.fewestMoves,
      bestScore: Number.isFinite(game.score)
        ? better(before.bestScore, game.score, false)
        : before.bestScore,
    },
  };
};

export const winRate = (entry: StatsEntry): number =>
  entry.played === 0 ? 0 : Math.round((entry.won / entry.played) * 100);

export const statsForVariant = (stats: StatsMap, variant: VariantId): StatsEntry => {
  const rows = Object.entries(stats).filter(
    ([key]) => key === variant || key.startsWith(`${variant}-`),
  );
  const merged = rows.reduce<StatsEntry>(
    (sum, [, row]) => ({
      played: sum.played + row.played,
      won: sum.won + row.won,
      currentStreak: Math.max(sum.currentStreak, row.currentStreak),
      bestStreak: Math.max(sum.bestStreak, row.bestStreak),
      bestSeconds: pick(sum.bestSeconds, row.bestSeconds, true),
      fewestMoves: pick(sum.fewestMoves, row.fewestMoves, true),
      bestScore: pick(sum.bestScore, row.bestScore, false),
    }),
    emptyStats(),
  );
  return merged;
};

const pick = (a: number | null, b: number | null, lowerIsBetter: boolean): number | null => {
  if (a === null) return b;
  if (b === null) return a;
  return lowerIsBetter ? Math.min(a, b) : Math.max(a, b);
};
