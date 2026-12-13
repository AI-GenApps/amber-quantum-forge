import { CERTIFIED_SEEDS } from "./content/seeds";
import { type DealSpec, type GameOptions, optionsKey } from "./types";

export const certifiedCount = (options: GameOptions): number =>
  CERTIFIED_SEEDS[optionsKey(options)]?.length ?? 0;

export const hasWinnableDeals = (options: GameOptions): boolean => certifiedCount(options) > 0;

export const certifiedSeed = (options: GameOptions, index: number): number | null => {
  const seeds = CERTIFIED_SEEDS[optionsKey(options)];
  if (seeds === undefined || seeds.length === 0) return null;
  return seeds[((index % seeds.length) + seeds.length) % seeds.length] as number;
};

export const winnableDeal = (options: GameOptions, index: number): DealSpec | null => {
  const seed = certifiedSeed(options, index);
  return seed === null ? null : { options, seed };
};

export const isCertified = (deal: DealSpec): boolean =>
  CERTIFIED_SEEDS[optionsKey(deal.options)]?.includes(deal.seed) ?? false;
