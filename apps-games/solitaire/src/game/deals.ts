import {
  certifiedCount,
  type DealSource,
  type DealSpec,
  type GameOptions,
  hasWinnableDeals,
  MAX_SEED,
  winnableDeal,
} from "@web-games/solitaire-core";

/** FreeCell never deals an unwinnable hand, so it always draws from the proven list. */
export const dealSourceFor = (options: GameOptions, wanted: DealSource): DealSource => {
  if (!hasWinnableDeals(options)) return "random";
  return options.variant === "freecell" ? "winnable" : wanted;
};

export const pickDeal = (
  options: GameOptions,
  source: DealSource,
  random: () => number,
): DealSpec => {
  if (dealSourceFor(options, source) === "winnable") {
    const count = certifiedCount(options);
    const deal = winnableDeal(options, Math.floor(random() * count));
    if (deal) return deal;
  }
  return { options, seed: Math.floor(random() * (MAX_SEED + 1)) };
};

export const parseDealNumber = (text: string): number | null => {
  const trimmed = text.trim();
  if (!/^\d{1,10}$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return value >= 0 && value <= MAX_SEED ? value : null;
};
