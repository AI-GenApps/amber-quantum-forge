import { ready } from "../i18n";
import type { GameModule } from "./module";
import type { CatalogEntry as GameEntry } from "./types";

const cache = new Map<number, Promise<GameModule>>();

/**
 * Loads a game's module once and checks that it is the game the entry names, so a wrong import in
 * `entries.ts` fails at launch with a message instead of showing another game.
 */
export const loadGame = (entry: GameEntry): Promise<GameModule> => {
  if (entry.roomOnly) throw Error(entry.name + " requires a room");
  const cached = cache.get(entry.id);
  if (cached) return cached;
  const pending = entry.load().then(async ({ game }) => {
    if (!game?.core || !game.Seat) {
      throw new Error(
        `catalog: ${entry.id}-${entry.slug} did not export a game with core and Seat`,
      );
    }
    const expected = `${entry.id}-${entry.slug}`;
    if (game.core.id !== expected) {
      throw new Error(`catalog: entry ${expected} loaded a game whose core id is ${game.core.id}`);
    }
    if (entry.hasBot && !game.core.bot) {
      throw new Error(`catalog: ${expected} says it has a bot but its core has none`);
    }
    await ready();
    return game;
  });
  // A failed load is not cached, so the player can try again.
  pending.catch(() => cache.delete(entry.id));
  cache.set(entry.id, pending);
  return pending;
};

export const clearGameCache = (): void => cache.clear();
