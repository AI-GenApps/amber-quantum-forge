import type { Rng } from "@web-games/kit";
import {
  CARD_SIZE,
  type Card,
  type Item,
  makeItem,
  relation,
  SHAPES,
  type Shape,
  TINTS,
  type Tint,
  TRAY_SIZE,
  type Tray,
} from "./items";

/** About 6 in 10 cards have a matching item; the rest need the "absent from the card" answer. */
export const MATCH_CHANCE = 0.6;

export interface Deal {
  readonly card: Card;
  readonly tray: Tray;
}

type Pair = readonly [Shape, Tint];

const pairs = (shapes: readonly Shape[], tints: readonly Tint[]): Pair[] =>
  shapes.flatMap((shape) => tints.map((tint): Pair => [shape, tint]));

/**
 * A seeded card and tray. The card holds two items with different shapes and tints. The tray
 * holds five distinct items: four decoys that each share exactly one trait (shape or tint) with
 * the card, plus either one item equal to a card item, or one item sharing nothing with it.
 */
export const dealCard = (rng: Rng): Deal => {
  const shapes = rng.shuffle(SHAPES).slice(0, CARD_SIZE);
  const tints = rng.shuffle(TINTS).slice(0, CARD_SIZE);
  const cardPairs: Pair[] = [
    [shapes[0] as Shape, tints[0] as Tint],
    [shapes[1] as Shape, tints[1] as Tint],
  ];
  const card = cardPairs.map(([shape, tint]) => makeItem(shape, tint, rng)) as unknown as Card;

  const restShapes = SHAPES.filter((s) => !shapes.includes(s));
  const restTints = TINTS.filter((t) => !tints.includes(t));
  // Shares a shape only (a card shape with a tint off the card) or a tint only.
  const decoyPool = [...pairs(shapes, restTints), ...pairs(restShapes, tints)];
  const decoys = rng.shuffle(decoyPool).slice(0, TRAY_SIZE - 1);
  const answerPool = rng.chance(MATCH_CHANCE) ? cardPairs : pairs(restShapes, restTints);
  const [shape, tint] = rng.pick(answerPool);
  const items: Item[] = [...decoys, [shape, tint] as Pair].map(([s, t]) => makeItem(s, t, rng));
  const tray = rng.shuffle(items);
  if (tray.some((item) => relation(card, item) === "mixed")) {
    throw new Error(
      "shape snap: dealt a tray item that shares both traits with different card items",
    );
  }
  return { card, tray };
};
