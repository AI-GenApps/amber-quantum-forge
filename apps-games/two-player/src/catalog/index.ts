import { ENTRIES } from "./entries";
import type { ArchetypeId, GameEntry } from "./types";

export { clearGameCache, loadGame } from "./loader";
export type { GameModule, SeatProps, TableProps } from "./module";
export { defineGame } from "./module";
export type { ArchetypeId, GameEntry } from "./types";
export { ARCHETYPES } from "./types";

/** Reads the entries, sorted by number, and rejects duplicates so a batch merge mistake fails loudly. */
export const buildCatalog = (entries: readonly GameEntry[]): readonly GameEntry[] => {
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

export const CATALOG: readonly GameEntry[] = buildCatalog(ENTRIES);

export type CatalogFilter = ArchetypeId | "all";

export const filterCatalog = (
  games: readonly GameEntry[],
  filter: CatalogFilter,
): readonly GameEntry[] =>
  filter === "all" ? games : games.filter((game) => game.archetype === filter);

export const findGame = (games: readonly GameEntry[], slug: string): GameEntry | null =>
  games.find((game) => game.slug === slug) ?? null;
