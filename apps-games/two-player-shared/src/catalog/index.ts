import { messages } from "../i18n";
import { ENTRIES } from "./entries";
import type { ArchetypeId, CatalogEntry as GameEntry, GameEntry as LocalEntry } from "./types";

export { clearGameCache, loadGame } from "./loader";
export type { GameModule, SeatProps, TableProps } from "./module";
export { defineGame } from "./module";
export type { ArchetypeId, CatalogEntry as GameEntry, GameEntry as LocalEntry } from "./types";
export { ARCHETYPES, kindText } from "./types";

/** Reads the entries, sorted by number, and rejects duplicates so a batch merge mistake fails loudly. */
export const buildCatalog = <T extends GameEntry>(entries: readonly T[]): readonly T[] => {
  const ids = new Set<number>();
  const slugs = new Set<string>();
  for (const entry of entries) {
    if (ids.has(entry.id) || slugs.has(entry.slug)) {
      throw new Error(`catalog: duplicate game ${entry.id}-${entry.slug}`);
    }
    ids.add(entry.id);
    slugs.add(entry.slug);
  }
  return [...entries].sort((a, b) => a.id - b.id);
};

export const CATALOG: readonly LocalEntry[] = buildCatalog(ENTRIES);

export type CatalogFilter = ArchetypeId | "all";

export const filterCatalog = (
  games: readonly GameEntry[],
  filter: CatalogFilter,
): readonly GameEntry[] =>
  filter === "all" ? games : games.filter((game) => game.archetype === filter);

export const findGame = <T extends GameEntry>(games: readonly T[], slug: string): T | null =>
  games.find((game) => game.slug === slug) ?? null;
export const ROOM_GAMES: readonly GameEntry[] = buildCatalog([
  ...CATALOG,
  {
    id: 117,
    slug: "ludo",
    name: "Ludo",
    archetype: "CD",
    minTouchPoints: 1,
    hasBot: false,
    batch: 12,
    roomOnly: true,
    maxPlayers: 4,
  },
  {
    id: 118,
    slug: "housie",
    name: "Housie",
    archetype: "CD",
    minTouchPoints: 1,
    hasBot: false,
    batch: 12,
    roomOnly: true,
    maxPlayers: 5,
  },
  {
    id: 119,
    slug: "crazy-eights",
    name: "Crazy Eights",
    archetype: "CD",
    minTouchPoints: 1,
    hasBot: false,
    batch: 12,
    roomOnly: true,
    maxPlayers: 5,
  },
  {
    id: 120,
    slug: "quiz-night",
    name: "Quiz Night",
    archetype: "CD",
    minTouchPoints: 1,
    hasBot: false,
    batch: 12,
    roomOnly: true,
    maxPlayers: 5,
  },
  {
    id: 121,
    slug: "sketch-guess",
    name: "Sketch & Guess",
    archetype: "CD",
    minTouchPoints: 1,
    hasBot: false,
    batch: 12,
    roomOnly: true,
    maxPlayers: 5,
  },
  {
    id: 125,
    slug: "impostor",
    name: "Impostor",
    archetype: "CD",
    minTouchPoints: 1,
    hasBot: false,
    batch: 12,
    roomOnly: true,
    maxPlayers: 5,
  },
  {
    id: 126,
    slug: "charades",
    name: "Charades",
    archetype: "CD",
    minTouchPoints: 1,
    hasBot: false,
    batch: 12,
    roomOnly: true,
    maxPlayers: 5,
  },
]);

/** Translated names by slug. English names stay in the entries, so this is empty in English. */
const names = messages("catalog/names", {} as Record<string, string>, () => {
  for (const game of ROOM_GAMES) {
    game.english ??= game.name;
    game.name = names[game.slug] ?? game.english;
  }
});
export const appGames = import.meta.env?.VITE_DUO_PARTY === "true" ? ROOM_GAMES : CATALOG;
