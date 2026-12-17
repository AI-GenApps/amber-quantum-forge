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

/** Longest profile name a private room shows (characters, not bytes). */
const LUDO_PROFILE_NAME_MAX_CHARS = 20;

/**
 * A player's own profile name as a private room may show it: control and zero-width characters
 * dropped, whitespace collapsed, at most `LUDO_PROFILE_NAME_MAX_CHARS` characters, and at least
 * one letter or digit. Anything else (not a string, empty, only symbols) is `null`: the seat then
 * gets a generated persona. Used for private rooms only, where no bot can sit.
 */
export function sanitizeProfileName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  // No `u` flag or `\p{...}` classes: the web app compiles this package for an ES5 target.
  const kept = raw
    .split("")
    .filter((char) => !isInvisible(char.charCodeAt(0)))
    .join("")
    .replace(/\s+/g, " ")
    .trim();
  const name = Array.from(kept).slice(0, LUDO_PROFILE_NAME_MAX_CHARS).join("").trim();
  return name.split("").some((char) => isNameCharacter(char.charCodeAt(0))) ? name : null;
}

/** Control characters and the zero-width, bidi and soft-hyphen format characters. */
function isInvisible(code: number): boolean {
  return (
    code < 0x20 ||
    (code >= 0x7f && code <= 0x9f) ||
    code === 0xad ||
    (code >= 0x200b && code <= 0x200f) ||
    (code >= 0x202a && code <= 0x202e) ||
    (code >= 0x2060 && code <= 0x2064) ||
    code === 0xfeff
  );
}

/**
 * Whether a UTF-16 unit can be part of a name: an ASCII letter or digit, or a non-ASCII unit
 * outside the punctuation, symbol, dingbat, CJK-punctuation, variation-selector and surrogate
 * (emoji) blocks. Letters of uncased scripts (Devanagari, Tamil, CJK) count.
 */
function isNameCharacter(code: number): boolean {
  if (code < 0x80) {
    return (
      (code >= 0x30 && code <= 0x39) ||
      (code >= 0x41 && code <= 0x5a) ||
      (code >= 0x61 && code <= 0x7a)
    );
  }
  if (code < 0xc0) return false;
  if (code >= 0x2000 && code <= 0x2bff) return false;
  if (code >= 0x3000 && code <= 0x303f) return false;
  if (code >= 0xd800 && code <= 0xdfff) return false;
  if (code >= 0xfe00 && code <= 0xfe0f) return false;
  if (code >= 0xff00 && code <= 0xff0f) return false;
  return true;
}

/**
 * The persona for one seat of a match. A `profileName` (already sanitized) is honoured only
 * where the caller has decided the match is a private room; every other seat gets the generated
 * persona. The name is made distinct from the names already at the table (case-insensitive)
 * with a numeric suffix; the avatar is always the deterministic generated one.
 */
export function seatPersonaFor(
  matchId: string,
  seat: number,
  taken: readonly (LudoPlayerRow | { persona?: LudoSeatPersona | null })[],
  profileName: string | null | undefined,
): LudoSeatPersona {
  const generated = botPersonaFor(matchId, seat, taken);
  if (!profileName) return generated;
  const used = new Set(
    taken.flatMap((row) => (row.persona ? [row.persona.name.toLowerCase()] : [])),
  );
  let name = profileName;
  for (let n = 2; used.has(name.toLowerCase()); n += 1) name = `${profileName} ${n}`;
  return { name, avatarId: generated.avatarId };
}
