/// What a client may learn about another seat (`bot-policy.md`, "Wire and privacy"): an opaque
/// per-match seat id, a display name and an avatar id. Never a Firebase uid, a `bot:` subject,
/// or whether the seat is a bot. The server keeps the truth in the player rows.
import { createHash } from "node:crypto";
import { persona as generatePersona, personaSeed } from "@repo/match-core";
import type { LudoPlayerRow, LudoSeatPersona } from "./store";

/**
 * The avatar ids of Ludo's own avatar set (`apps-native/games/ludo/lib/src/widgets/ludo_avatar.dart`:
 * every colour crossed with the face and spark motifs). A bot persona picks from these.
 */
export const LUDO_AVATAR_IDS: readonly string[] = [
  "red-face",
  "red-spark",
  "green-face",
  "green-spark",
  "yellow-face",
  "yellow-spark",
  "blue-face",
  "blue-spark",
];

/** Opaque, stable id of one seat of one match. Reveals nothing about who sits there. */
export function seatPublicId(matchId: string, seat: number): string {
  const digest = createHash("sha256")
    .update(`ludo-seat\u0000${matchId}\u0000${seat}`)
    .digest("hex");
  return `seat_${digest.slice(0, 16)}`;
}

/** Opaque stand-in for a room owner's uid, for everyone but the owner. */
export function roomOwnerPublicId(roomCode: string): string {
  const digest = createHash("sha256").update(`ludo-room-owner\u0000${roomCode}`).digest("hex");
  return `owner_${digest.slice(0, 16)}`;
}

/**
 * The persona for the bot seat `seat` of `matchId`. Deterministic: the same match and seat
 * always give the same persona, so a retried join never changes the name on screen. Names
 * already taken by other personas of the match are avoided.
 */
export function botPersonaFor(
  matchId: string,
  seat: number,
  taken: readonly (LudoPlayerRow | { persona?: LudoSeatPersona | null })[] = [],
): LudoSeatPersona {
  const avoidNames = taken.flatMap((row) => (row.persona ? [row.persona.name] : []));
  const { name, avatarId } = generatePersona(personaSeed(matchId, seat), {
    avatarIds: LUDO_AVATAR_IDS,
    avoidNames,
  });
  return { name, avatarId };
}

/** The name a client shows for a seat: a bot's persona name, or the cached human display name. */
export function seatDisplayName(
  row: Pick<LudoPlayerRow, "persona" | "displayNameCache">,
): string | null {
  return row.persona?.name ?? row.displayNameCache ?? null;
}
