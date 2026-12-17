import type { GameCore, GameOptions } from "@web-games/arcade-contract";
import { core as crowdCannon } from "@web-games/crowd-cannon-core";
import { core as dropFuse } from "@web-games/drop-fuse-core";
import { core as elementForge } from "@web-games/element-forge-core";
import { core as hexHive } from "@web-games/hex-hive-core";
import { core as mergeTrails } from "@web-games/merge-trails-core";
import { core as tideTiles } from "@web-games/tide-tiles-core";

/**
 * A core as the server sees it: it only replays untrusted JSON, so state and move types are
 * erased. (`GameCore` declares its members as methods, so any concrete core is assignable.)
 */
type AnyGameCore = GameCore<any, any, any, GameOptions>;

export interface ArcadeGameEntry {
  readonly gameId: string;
  readonly core: AnyGameCore;
  /**
   * A daily result only counts when the replayed game is over (a finished run). True for all six
   * games: each ends with "no legal move", a drop overflow or a won or lost battle, and a
   * half-played board would otherwise rank by whoever stops first.
   */
  readonly dailyRequiresFinish: boolean;
  /**
   * Optional floor for the replayed score of a daily result (default none). Crowd Cannon sets 1: a
   * lost battle replays to a finished run that scores 0 and must not take a place on the board.
   */
  readonly dailyMinScore?: number;
}

export interface ArcadeRegistry {
  /** The entry of a game id, or null for anything that is not a registered game. */
  get(gameId: string): ArcadeGameEntry | null;
  ids(): string[];
}

/** Games whose lost run is a finished game with score 0: only a won run is ranked. */
const WIN_ONLY_GAMES: ReadonlySet<string> = new Set(["crowd-cannon"]);

const entryFor = (core: AnyGameCore): ArcadeGameEntry => ({
  gameId: core.gameId,
  core,
  dailyRequiresFinish: true,
  ...(WIN_ONLY_GAMES.has(core.gameId) ? { dailyMinScore: 1 } : {}),
});

/** Builds a registry from entries; used by the default one and by tests with a fake core. */
export const createArcadeRegistry = (entries: readonly ArcadeGameEntry[]): ArcadeRegistry => {
  const byId = new Map(entries.map((entry) => [entry.gameId, entry]));
  return {
    get: (gameId) => byId.get(gameId) ?? null,
    ids: () => Array.from(byId.keys()),
  };
};

/**
 * The six games. Each game's milestone replaces the stub behind its `core` export; this file does
 * not change. `gameId` is read from the core itself so a core can never be filed under another
 * game's id (checked by `registry.test.ts` against `ARCADE_GAMES`).
 */
export const defaultArcadeRegistry: ArcadeRegistry = createArcadeRegistry(
  [tideTiles, hexHive, dropFuse, mergeTrails, elementForge, crowdCannon].map(entryFor),
);
