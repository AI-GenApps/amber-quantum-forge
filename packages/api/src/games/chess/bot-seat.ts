import { createHash } from "node:crypto";
import { type BotPersona, persona, personaSeed } from "@repo/match-core";
import type { ChessBotPersona, ChessColor, ChessMatchRecord } from "./contracts";

/// A server bot's seat in a chess match (epic 33, `bot-policy.md`). The bot is stored on the
/// match row (`botColor`, `botPersona`) with an opaque uid and no `chess_players` row; to a client
/// it is an ordinary player with a persona name and a display rating. Only the server can tell.

/** Every persona uses this avatar set (chess has no avatars on the wire yet). */
const CHESS_AVATAR_IDS = ["default"] as const;

/** How far the persona's display rating may sit from the human's. */
export const BOT_RATING_SPREAD = 60;

/**
 * The uid stored for a bot seat: 28 hex characters derived from the match and colour. It has the
 * length and alphabet of a real uid, never a `bot:` prefix, and no player row.
 */
export function botSeatUid(matchId: string, color: ChessColor): string {
  return createHash("sha256")
    .update(`chess-bot-seat:${matchId}:${color}`)
    .digest("hex")
    .slice(0, 28);
}

/** Deterministic persona for the bot seat of `matchId`, rated near the human it plays. */
export function botPersonaFor(
  matchId: string,
  color: ChessColor,
  human: { nickname: string; rating: number },
): ChessBotPersona {
  const made: BotPersona = persona(personaSeed(matchId, color === "white" ? 0 : 1), {
    avatarIds: CHESS_AVATAR_IDS,
    humanRating: human.rating,
    ratingSpread: BOT_RATING_SPREAD,
    avoidNames: [human.nickname],
  });
  return {
    name: made.name,
    avatarId: made.avatarId,
    rating: Math.max(100, made.rating ?? human.rating),
  };
}

/** Whether `match` has a server bot seat. */
export const hasBot = (match: Pick<ChessMatchRecord, "botColor">): boolean =>
  match.botColor !== null;

/** Whether `color` is the bot's seat. */
export const isBotColor = (match: Pick<ChessMatchRecord, "botColor">, color: ChessColor): boolean =>
  match.botColor === color;

/** Whether `uid` is the bot's seat of `match`. */
export function isBotUid(
  match: Pick<ChessMatchRecord, "botColor" | "whiteUid" | "blackUid">,
  uid: string,
): boolean {
  if (match.botColor === null) return false;
  return (match.botColor === "white" ? match.whiteUid : match.blackUid) === uid;
}

/** The opaque id a relay token carries for `uid`'s seat in `matchId` (never the uid itself). */
export function seatPublicId(matchId: string, color: ChessColor): string {
  return `seat_${createHash("sha256").update(`chess-seat:${matchId}:${color}`).digest("hex").slice(0, 16)}`;
}
