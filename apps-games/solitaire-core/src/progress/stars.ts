import { CARD_BACKS, CARD_FACES, type Cosmetic, STAR_RULES, TABLE_THEMES } from "../economy";

export type StarCount = 0 | 1 | 2 | 3;
export type DealStars = Readonly<Record<string, number>>;

export const starsForWin = (hints: number): 1 | 2 | 3 => {
  if (hints <= 0) return STAR_RULES.noHints;
  return hints <= STAR_RULES.fewHintsMax ? STAR_RULES.fewHints : STAR_RULES.manyHints;
};

const clampStars = (value: number): StarCount => {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(3, Math.floor(value))) as StarCount;
};

export const bestStars = (a: number, b: number): StarCount => clampStars(Math.max(a, b));

export const dealStarCount = (stars: DealStars, id: string): StarCount =>
  clampStars(stars[id] ?? 0);

export const recordWinStars = (stars: DealStars, id: string, hints: number): DealStars => {
  if (id in stars) return stars;
  return { ...stars, [id]: starsForWin(hints) };
};

export const totalStars = (stars: DealStars): number =>
  Object.values(stars).reduce((sum: number, value) => sum + clampStars(value), 0);

export interface Unlock {
  readonly kind: "table" | "back" | "face";
  readonly id: string;
  readonly name: string;
  readonly stars: number;
}

const tag = (kind: Unlock["kind"], list: readonly Cosmetic[]): Unlock[] =>
  list.map((entry) => ({ kind, ...entry }));

export const ALL_UNLOCKS: readonly Unlock[] = [
  ...tag("table", TABLE_THEMES),
  ...tag("back", CARD_BACKS),
  ...tag("face", CARD_FACES),
]
  .filter((unlock) => unlock.stars > 0)
  .sort((a, b) => a.stars - b.stars);

export interface UnlockedCosmetics {
  readonly tables: readonly Cosmetic[];
  readonly backs: readonly Cosmetic[];
  readonly faces: readonly Cosmetic[];
}

export const unlockedCosmetics = (total: number): UnlockedCosmetics => ({
  tables: TABLE_THEMES.filter((entry) => total >= entry.stars),
  backs: CARD_BACKS.filter((entry) => total >= entry.stars),
  faces: CARD_FACES.filter((entry) => total >= entry.stars),
});

export interface NextUnlock extends Unlock {
  readonly remaining: number;
}

export const nextUnlock = (total: number): NextUnlock | null => {
  const next = ALL_UNLOCKS.find((unlock) => unlock.stars > total);
  return next ? { ...next, remaining: next.stars - total } : null;
};

export const unlocksReached = (total: number): Unlock[] =>
  ALL_UNLOCKS.filter((unlock) => unlock.stars <= total);

export const newlyReached = (before: number, after: number): Unlock[] =>
  ALL_UNLOCKS.filter((unlock) => unlock.stars > before && unlock.stars <= after);
