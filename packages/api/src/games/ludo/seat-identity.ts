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
 * The persona for seat `seat` of `matchId`, used for every seat, human or bot. Deterministic: the same match and seat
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

/**
 * The personas a client sees for the seats of ONE match, by seat. Every seat, human or bot, has
 * one, so the shape of a seat never tells a client whether it is a bot. A row written before
 * personas covered humans has none stored: it gets the deterministic persona for its match and
 * seat, derived across the whole roster in seat order and avoiding the names already taken, so
 * two such seats never show the same name.
 */
export function rosterPersonas(rows: readonly LudoPlayerRow[]): Map<number, LudoSeatPersona> {
  const personas = new Map<number, LudoSeatPersona>();
  const taken: { persona: LudoSeatPersona }[] = [];
  for (const row of rows) {
    if (row.persona) {
      personas.set(row.seat, row.persona);
      taken.push({ persona: row.persona });
    }
  }
  for (const row of [...rows].sort((a, b) => a.seat - b.seat)) {
    if (row.persona) continue;
    const derived = botPersonaFor(row.matchId, row.seat, taken);
    personas.set(row.seat, derived);
    taken.push({ persona: derived });
  }
  return personas;
}
