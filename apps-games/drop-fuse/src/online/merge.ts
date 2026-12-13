import { type MergeResult, saveDigest } from "@web-games/arcade-online";
import {
  type CurrentGame,
  type DailyRecord,
  decodeMoves,
  SAVE_VERSION,
  type Save,
} from "@web-games/drop-fuse-core";

const movesIn = (game: CurrentGame): number => {
  const decoded = decodeMoves(game.moves);
  return decoded.ok ? decoded.moves.length : 0;
};

/** The later board wins; the same board keeps the higher score (then the higher tier). */
const pickDaily = (a: DailyRecord | null, b: DailyRecord | null): DailyRecord | null => {
  if (a === null || b === null) return a ?? b;
  if (a.date !== b.date) return a.date > b.date ? a : b;
  if (a.score !== b.score) return a.score > b.score ? a : b;
  return a.best >= b.best ? a : b;
};

/**
 * Which game in progress survives. A save has no timestamp, so "newer" is read from the finished
 * games: the side that finished more games moved on since the other one was written (its game in
 * progress, or the lack of one, is the current state). At equal counts a game in progress beats
 * none, the same game with more drops beats fewer, and two different games keep this device's.
 */
const pickCurrent = (local: Save, server: Save): CurrentGame | null => {
  if (local.gamesPlayed !== server.gamesPlayed) {
    return local.gamesPlayed > server.gamesPlayed ? local.current : server.current;
  }
  const a = local.current;
  const b = server.current;
  if (a === null || b === null) return a ?? b;
  if (a.seed === b.seed) return movesIn(b) > movesIn(a) ? b : a;
  return a;
};

/**
 * The game-specific cloud merge: the best score, highest tier, longest chain and number of games
 * are the maximum of both copies (nothing a player earned is lost; counts cannot be added because
 * the two copies may share games), the daily record is the later board, and the game in progress
 * is the newer one (see {@link pickCurrent}). Pure; both saves already passed `validateSave`.
 */
export const mergeSaves = (local: Save, server: Save): MergeResult<Save> => {
  const merged: Save = {
    version: SAVE_VERSION,
    bestScore: Math.max(local.bestScore, server.bestScore),
    highestTier: Math.max(local.highestTier, server.highestTier),
    longestChain: Math.max(local.longestChain, server.longestChain),
    gamesPlayed: Math.max(local.gamesPlayed, server.gamesPlayed),
    daily: pickDaily(local.daily, server.daily),
    current: pickCurrent(local, server),
  };
  const digest = saveDigest(merged);
  if (digest === saveDigest(local)) return { choice: "local" };
  if (digest === saveDigest(server)) return { choice: "server" };
  return { choice: "merged", save: merged };
};

/** A short line about a save for the "which one to keep" choice (never needed with this merge). */
export const summarizeSave = (save: Save): string =>
  `${save.gamesPlayed} games, best score ${save.bestScore}`;
