export type CrownTier = "platinum" | "gold" | "none";

/**
 * Crowns earned for one game against the computer.
 * - `none`: no win (loss, draw) or an assisted win (evaluation bar was on). gold is 0.
 * - `gold`: a win; `gold` is how many of the 3 gold crowns are left (0..3).
 * - `platinum`: a timed win with no hints and no undos. It replaces the gold crowns,
 *   so gold is 0 (the tier alone carries the award).
 */
export interface Crowns {
  readonly tier: CrownTier;
  readonly gold: 0 | 1 | 2 | 3;
}

export interface CrownInput {
  readonly won: boolean;
  readonly hintsUsed: number;
  readonly undosUsed: number;
  /** Any time control other than "None". */
  readonly timed: boolean;
  /** The evaluation bar was shown at any point during the game. */
  readonly assisted: boolean;
}

export const MAX_GOLD = 3;

export const NO_CROWNS: Crowns = { tier: "none", gold: 0 };
export const PLATINUM_CROWN: Crowns = { tier: "platinum", gold: 0 };

const count = (value: number): number =>
  Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;

export const computeCrowns = (input: CrownInput): Crowns => {
  if (!input.won || input.assisted) return NO_CROWNS;
  const hints = count(input.hintsUsed);
  const undos = count(input.undosUsed);
  if (input.timed && hints === 0 && undos === 0) return PLATINUM_CROWN;
  const gold = Math.max(0, MAX_GOLD - hints - undos) as 0 | 1 | 2 | 3;
  return { tier: "gold", gold };
};

/** Order of awards: none < 0 Gold < 1 < 2 < 3 < Platinum. */
export const crownRank = (crowns: Crowns): number => {
  if (crowns.tier === "none") return 0;
  if (crowns.tier === "platinum") return MAX_GOLD + 2;
  return 1 + crowns.gold;
};

export const crownFromRank = (rank: number): Crowns => {
  if (rank <= 0) return NO_CROWNS;
  if (rank >= MAX_GOLD + 2) return PLATINUM_CROWN;
  return { tier: "gold", gold: (rank - 1) as 0 | 1 | 2 | 3 };
};

/** Negative when a is worse than b, 0 when equal, positive when a is better. */
export const compareTier = (a: Crowns, b: Crowns): number => crownRank(a) - crownRank(b);

/** The better of two awards; a missing previous best counts as no crowns. */
export const bestOf = (previous: Crowns | null | undefined, next: Crowns): Crowns =>
  previous != null && compareTier(previous, next) >= 0 ? previous : next;
