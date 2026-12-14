import { ENTRIES } from "./entries";
import type { ArchetypeId, GameEntry } from "./types";

export type { ArchetypeId, GameEntry } from "./types";
export { ARCHETYPES } from "./types";

export const CATALOG: readonly GameEntry[] = [...ENTRIES].sort((a, b) => a.id - b.id);

export type CatalogFilter = ArchetypeId | "all";

export const filterCatalog = (
  games: readonly GameEntry[],
  filter: CatalogFilter,
): readonly GameEntry[] =>
  filter === "all" ? games : games.filter((game) => game.archetype === filter);
