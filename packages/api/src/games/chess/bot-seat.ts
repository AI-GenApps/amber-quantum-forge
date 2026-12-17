import { createHash } from "node:crypto";
import { type BotPersona, persona, personaSeed } from "@repo/match-core";
import type { ChessBotPersona, ChessColor, ChessMatchRecord } from "./contracts";
import { isValidUsername } from "./username";

/// A server bot's seat in a chess match (epic 33, `bot-policy.md`). The bot is stored on the
/// match row (`botColor`, `botPersona`) with an opaque uid and no `chess_players` row; to a client
/// it is an ordinary player with a persona name and a display rating. Only the server can tell.

/** Every persona uses this avatar set (chess has no avatars on the wire yet). */
const CHESS_AVATAR_IDS = ["default"] as const;

/** How far the persona's display rating may sit from the human's. */
const BOT_RATING_SPREAD = 60;

const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

/** A Firebase uid is 28 characters of base62 (mixed case). */
const UID_LENGTH = 28;

/**
 * The uid stored for a bot seat: 28 base62 characters derived from the match and colour, the
 * length and alphabet of a real Firebase uid, never a `bot:` prefix and no player row. A bot
 * keeps its seat uid across rematches (`startRematch` reuses it), as a person's uid never changes.
 */
export function botSeatUid(matchId: string, color: ChessColor): string {
  const digest = createHash("sha256").update(`chess-bot-seat:${matchId}:${color}`).digest();
  let uid = "";
  for (let i = 0; i < UID_LENGTH; i++) uid += BASE62.charAt((digest[i] as number) % BASE62.length);
  return uid;
}

/** A persona name fit for chess's username rules (3-20 letters, digits and `_`), or `null`. */
export function chessPersonaName(name: string): string | null {
  const fitted = name.replace(/\./g, "_");
  return isValidUsername(fitted, "other") ? fitted : null;
}

/** Candidate seeds tried in turn when a persona name does not fit or is taken. */
const MAX_PERSONA_ATTEMPTS = 12;

function personaCandidate(
  matchId: string,
  color: ChessColor,
  human: { nickname: string; rating: number },
  attempt: number,
): ChessBotPersona | null {
  const seat = color === "white" ? 0 : 1;
  const made: BotPersona = persona(
    personaSeed(attempt === 0 ? matchId : `${matchId}~${attempt}`, seat),
    {
      avatarIds: CHESS_AVATAR_IDS,
      humanRating: human.rating,
      ratingSpread: BOT_RATING_SPREAD,
      avoidNames: [human.nickname],
    },
  );
  const name = chessPersonaName(made.name);
  if (!name) return null;
  return {
    name,
    avatarId: made.avatarId,
    rating: Math.max(100, made.rating ?? human.rating),
  };
}

/**
 * Deterministic persona for the bot seat of `matchId`, rated near the human it plays. Its name
 * follows chess's username rules (so no name is one a person could not have) and is not the name
 * of any live player: `isTaken` is asked in the transaction and another seed is tried on a clash.
 */
export async function botPersonaFor(
  matchId: string,
  color: ChessColor,
  human: { nickname: string; rating: number },
  isTaken: (name: string) => Promise<boolean>,
): Promise<ChessBotPersona> {
  let first: ChessBotPersona | null = null;
  for (let attempt = 0; attempt < MAX_PERSONA_ATTEMPTS; attempt++) {
    const candidate = personaCandidate(matchId, color, human, attempt);
    if (!candidate) continue;
    first ??= candidate;
    if (!(await isTaken(candidate.name))) return candidate;
  }
  // Every drawn name is taken: number the first one until it is free.
  if (first) {
    for (let n = 1; n < 100; n++) {
      const name = `${first.name.slice(0, 17)}_${String(n).padStart(2, "0")}`;
      if (isValidUsername(name, "other") && !(await isTaken(name))) return { ...first, name };
    }
  }
  throw new Error("no free bot persona name");
}

/** Whether `match` has a server bot seat. */
export const hasBot = (match: Pick<ChessMatchRecord, "botColor">): boolean =>
  match.botColor !== null;

/** Whether `color` is the bot's seat. */
export const isBotColor = (match: Pick<ChessMatchRecord, "botColor">, color: ChessColor): boolean =>
  match.botColor === color;

/** The opaque id a relay token carries for `uid`'s seat in `matchId` (never the uid itself). */
export function seatPublicId(matchId: string, color: ChessColor): string {
  return `seat_${createHash("sha256").update(`chess-seat:${matchId}:${color}`).digest("hex").slice(0, 16)}`;
}

/**
 * The strength band of a bot persona rating, for the admin report's "human win rate by
 * difficulty". The bands are the rating steps `botStrength` (bot-engine.ts) maps to a search
 * depth, so each label is one engine setting; keep them in step.
 */
export function botDifficultyLabel(rating: number): string {
  if (rating < 800) return "under 800";
  if (rating < 1100) return "800-1099";
  if (rating < 1400) return "1100-1399";
  if (rating < 1700) return "1400-1699";
  if (rating < 2000) return "1700-1999";
  return "2000+";
}
