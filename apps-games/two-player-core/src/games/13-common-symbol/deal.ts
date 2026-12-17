import type { Rng } from "@web-games/kit";
import type { PerSeat } from "../../match/seats";
import type { Card, Deal, Placed } from "./types";

/** The twenty-four symbols a card is drawn from. Their artwork lives in the view. */
export const SYMBOL_NAMES = [
  "sun",
  "moon",
  "bolt",
  "leaf",
  "flame",
  "key",
  "bell",
  "gem",
  "anchor",
  "cloud",
  "crown",
  "kite",
  "fish",
  "house",
  "tree",
  "teacup",
  "boot",
  "clock",
  "gear",
  "snowflake",
  "eye",
  "heart",
  "umbrella",
  "rocket",
] as const;

export const POOL_SIZE = SYMBOL_NAMES.length;
export const CARD_SYMBOLS = 8;
/** Radius of a small, medium and large symbol, in card units (the card has radius 1). */
export const SCALE_RADIUS = [0.17, 0.22, 0.28] as const;
const GAP = 0.03;
const RIM = 0.04;

const randomScale = (rng: Rng): 0 | 1 | 2 => rng.pick([0, 1, 2] as const);

/** Places symbols largest first at random spots that do not overlap; null when it cannot. */
const scatter = (symbols: readonly number[], rng: Rng, tries: number): Card | null => {
  const sized = symbols
    .map((symbol) => ({ symbol, scale: randomScale(rng) }))
    .sort((a, b) => b.scale - a.scale);
  const placed: Placed[] = [];
  for (const { symbol, scale } of sized) {
    const radius = SCALE_RADIUS[scale];
    let spot: Placed | null = null;
    for (let attempt = 0; attempt < tries && spot === null; attempt += 1) {
      const reach = 1 - radius - RIM;
      const angle = rng.float(0, Math.PI * 2);
      const distance = reach * Math.sqrt(rng.next());
      const x = Math.cos(angle) * distance;
      const y = Math.sin(angle) * distance;
      const clear = placed.every(
        (other) => Math.hypot(other.x - x, other.y - y) >= radius + SCALE_RADIUS[other.scale] + GAP,
      );
      if (clear) spot = { symbol, x, y, scale, rotation: rng.float(0, 360) };
    }
    if (spot === null) return null;
    placed.push(spot);
  }
  return placed;
};

/** Seven small symbols on a ring and one in the middle: always fits. Used when scattering fails. */
export const ringCard = (symbols: readonly number[], rng: Rng): Card =>
  symbols.map((symbol, i) => {
    const angle = (i / (CARD_SYMBOLS - 1)) * Math.PI * 2;
    const middle = i === CARD_SYMBOLS - 1;
    return {
      symbol,
      x: middle ? 0 : Math.cos(angle) * 0.62,
      y: middle ? 0 : Math.sin(angle) * 0.62,
      scale: 1,
      rotation: rng.float(0, 360),
    };
  });

/** A card of eight symbols at random places, sizes and angles. */
export const layoutCard = (symbols: readonly number[], rng: Rng, tries = 60): Card => {
  if (symbols.length !== CARD_SYMBOLS) {
    throw new Error(`layoutCard: a card holds ${CARD_SYMBOLS} symbols, got ${symbols.length}`);
  }
  for (let round = 0; round < 40; round += 1) {
    const card = scatter(symbols, rng, tries);
    if (card) return card;
  }
  return ringCard(symbols, rng);
};

/**
 * A deal: fifteen different symbols from the pool, one shared by both cards and seven on each
 * card alone, so the cards share exactly one symbol. Which card goes to seat 1 alternates by deal.
 */
export const makeDeal = (index: number, rng: Rng): Deal => {
  const pool = rng.shuffle(Array.from({ length: POOL_SIZE }, (_, i) => i));
  const shared = pool[0] as number;
  const first = rng.shuffle([shared, ...pool.slice(1, 8)]);
  const second = rng.shuffle([shared, ...pool.slice(8, 15)]);
  const cards = { first: layoutCard(first, rng), second: layoutCard(second, rng) };
  const swap = index % 2 === 0;
  const seats: PerSeat<Card> = swap
    ? { p1: cards.second, p2: cards.first }
    : { p1: cards.first, p2: cards.second };
  return { index, cards: seats, shared };
};

/** The symbols both cards show; a deal has exactly one. */
export const commonSymbols = (a: Card, b: Card): number[] => {
  const other = new Set(b.map((p) => p.symbol));
  return a.map((p) => p.symbol).filter((symbol) => other.has(symbol));
};
