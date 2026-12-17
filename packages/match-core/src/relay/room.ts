import type { GameId } from "../types";

/** A game id is a non-empty string without `:` (the room key separator). */
export function isValidGameId(gameId: string): boolean {
  return gameId.length > 0 && !gameId.includes(":");
}

/** Room a match's sockets join: `<gameId>:<matchId>`. */
export function roomKey(gameId: GameId, matchId: string): string {
  if (!isValidGameId(gameId)) {
    throw new RangeError(`roomKey: invalid gameId ${JSON.stringify(gameId)}`);
  }
  if (matchId.length === 0) throw new RangeError("roomKey: matchId must not be empty");
  return `${gameId}:${matchId}`;
}

/** Inverse of `roomKey`, or `null` when `key` is not a room key. */
export function parseRoomKey(key: string): { gameId: GameId; matchId: string } | null {
  const at = key.indexOf(":");
  if (at <= 0 || at === key.length - 1) return null;
  return { gameId: key.slice(0, at), matchId: key.slice(at + 1) };
}
