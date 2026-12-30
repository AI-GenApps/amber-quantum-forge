import { ENTRIES } from "./entries";
import type { ArchetypeId, CatalogEntry as GameEntry, GameEntry as LocalEntry } from "./types";

export { clearGameCache, loadGame } from "./loader";
export type { GameModule, SeatProps, TableProps } from "./module";
export { defineGame } from "./module";
export type { ArchetypeId, CatalogEntry as GameEntry, GameEntry as LocalEntry } from "./types";
export { ARCHETYPES } from "./types";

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
    blurb: "2–4 players · One phone each",
    rules:
      "Roll six to leave the yard. Stars and starts are safe. Roll again on a six, capture or home finish. Three sixes end your turn. Land exactly to bring all four home first.",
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
    blurb: "2–5 players · One phone each",
    rules:
      "Tap called numbers. Claim five hits or a completed line for 1 point each. Full House earns 3 and ends play. Most points wins. Full House breaks a tie.",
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
    blurb: "2–5 players · One phone each",
    rules:
      "Match the suit or rank. An eight lets you choose any suit. Draw one instead and play only that card or pass. Empty your hand first. If nobody can draw and everyone passes, lowest total wins. Eights cost 50, face cards 10 and aces 1.",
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
    blurb: "2–5 players · One phone each",
    rules:
      "Answer 10 questions together. Tap once in 15 seconds to lock your choice. Correct answers earn 500 points plus up to 500 for speed. Most points wins. Tied leaders draw.",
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
    blurb: "3–5 players · One phone each",
    rules:
      "Draw twice each. Pick a word in 10 seconds, then draw for 60. Guess quickly for 500–1,000 points. The artist earns the average including misses. Most points wins. Tied leaders draw.",
  },
]);
export const appGames = import.meta.env?.VITE_DUO_PARTY === "true" ? ROOM_GAMES : CATALOG;
