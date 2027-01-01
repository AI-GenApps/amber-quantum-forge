import { hashString, localDateKey, type Rng } from "@web-games/kit";
import type { GameEntry } from "../catalog";

/** The game of the day: the same all day (local date) on every device with the same catalog. */
export const dailyPick = (games: readonly GameEntry[], date: Date): GameEntry | null =>
  [...games].sort((a, b) => a.id - b.id)[
    hashString(`thumbfoolery|pick|${localDateKey(date)}`) % games.length
  ] ?? null;

/** "Surprise us": a random game, never the one it gave last time when there is another. */
export const createSurprise = (rng: Pick<Rng, "int">) => {
  let last: string | null = null;
  return (games: readonly GameEntry[]): GameEntry | null => {
    const pool = games.length > 1 ? games.filter((game) => game.slug !== last) : games;
    const picked = pool.length > 0 ? (pool[rng.int(pool.length)] ?? null) : null;
    if (picked) last = picked.slug;
    return picked;
  };
};
