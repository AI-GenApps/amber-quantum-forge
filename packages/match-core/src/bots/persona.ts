import { BOT_NAMES } from "./names";
import { createRng, pickOne, randomInt } from "./prng";

export interface BotPersona {
  /** Display name, possibly in handle style (`Riya_07`). Never a real user's name. */
  name: string;
  /** An id from the game's own avatar set. */
  avatarId: string;
  /** Display rating, present only when the game supplied `humanRating`. */
  rating?: number;
}

export interface PersonaOptions {
  /** The game's avatar ids; one is picked. Must be non-empty. */
  avatarIds: readonly string[];
  /** The human opponent's rating. When set, the persona gets a rating near it. */
  humanRating?: number;
  /** Maximum distance of the persona's rating from `humanRating`. Default 60. */
  ratingSpread?: number;
  /** Chance the name is rendered as a handle such as `Riya_07`. Default 0.35. */
  handleChance?: number;
  /** Names to avoid (for example the human's own name), compared case-insensitively. */
  avoidNames?: readonly string[];
}

const MAX_NAME_LENGTH = 16;

/** Seed shared by every consumer of one bot seat, so replays agree. */
export function personaSeed(matchId: string, seat: number): string {
  return `${matchId}:${seat}`;
}

function toHandle(rng: () => number, base: string): string {
  const digits = String(randomInt(rng, 1, 99)).padStart(2, "0");
  const style = Math.floor(rng() * 4);
  let handle: string;
  if (style === 0) handle = `${base}_${digits}`;
  else if (style === 1) handle = `${base.toLowerCase()}${digits}`;
  else if (style === 2) handle = `${base}.${digits}`;
  else handle = `${base}${randomInt(rng, 1985, 2009)}`;
  return handle.length <= MAX_NAME_LENGTH ? handle : base;
}

/**
 * Deterministic human-like persona for a bot seat. The same seed and options
 * always return the same persona. Free and unrated play only: callers must
 * not create personas for staked or rated matches (see `bot-policy.md`).
 */
export function persona(seed: string, options: PersonaOptions): BotPersona {
  if (options.avatarIds.length === 0) {
    throw new RangeError("persona: avatarIds must not be empty");
  }
  const rng = createRng(`persona:${seed}`);
  const avoid = new Set((options.avoidNames ?? []).map((name) => name.toLowerCase()));
  let base = pickOne(rng, BOT_NAMES);
  for (let attempt = 0; attempt < 8 && avoid.has(base.toLowerCase()); attempt++) {
    base = pickOne(rng, BOT_NAMES);
  }
  const handleChance = options.handleChance ?? 0.35;
  const name = rng() < handleChance ? toHandle(rng, base) : base;
  const avatarId = pickOne(rng, options.avatarIds);
  if (options.humanRating === undefined) return { name, avatarId };
  const spread = Math.max(0, Math.floor(options.ratingSpread ?? 60));
  const rating = Math.max(0, Math.round(options.humanRating) + randomInt(rng, -spread, spread));
  return { name, avatarId, rating };
}
