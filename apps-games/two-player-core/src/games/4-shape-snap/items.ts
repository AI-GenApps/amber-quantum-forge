import type { Rng } from "@web-games/kit";

export const SHAPES = ["disc", "triangle", "square", "star", "drop", "bolt"] as const;
export const TINTS = ["coral", "blue", "teal", "butter", "violet"] as const;
export type Shape = (typeof SHAPES)[number];
export type Tint = (typeof TINTS)[number];

/** One drawn item. Identity is shape plus tint; tilt (degrees) and scale are only looks. */
export interface Item {
  readonly shape: Shape;
  readonly tint: Tint;
  readonly tilt: number;
  readonly scale: number;
}

export const TRAY_SIZE = 5;
export const CARD_SIZE = 2;

export type Card = readonly [Item, Item];
export type Tray = readonly Item[];

export const sameItem = (a: Item, b: Item): boolean => a.shape === b.shape && a.tint === b.tint;

export const makeItem = (shape: Shape, tint: Tint, rng: Rng): Item => ({
  shape,
  tint,
  tilt: rng.range(-12, 12),
  scale: rng.range(90, 110) / 100,
});

/** Shape and tint of every item on the card, for the "shares only one" tests. */
const traits = (card: Card): { shapes: ReadonlySet<Shape>; tints: ReadonlySet<Tint> } => ({
  shapes: new Set(card.map((item) => item.shape)),
  tints: new Set(card.map((item) => item.tint)),
});

/** How an item relates to the card: the same as a card item, one trait shared, or nothing shared. */
export type Relation = "same" | "shares-one" | "absent" | "mixed";

export const relation = (card: Card, item: Item): Relation => {
  if (card.some((c) => sameItem(c, item))) return "same";
  const { shapes, tints } = traits(card);
  const inShape = shapes.has(item.shape);
  const inTint = tints.has(item.tint);
  if (inShape && inTint) return "mixed";
  if (inShape || inTint) return "shares-one";
  return "absent";
};

/**
 * The one correct tray index: the item equal to a card item, or when the tray has none, the item
 * whose shape and tint both appear nowhere on the card. -1 when the tray is not a valid deal.
 * Scoring and the bot both use this.
 */
export const correctIndex = (card: Card, tray: Tray): number => {
  const kinds = tray.map((item) => relation(card, item));
  const same = kinds.flatMap((kind, i) => (kind === "same" ? [i] : []));
  if (same.length === 1) return same[0] as number;
  if (same.length > 1) return -1;
  const absent = kinds.flatMap((kind, i) => (kind === "absent" ? [i] : []));
  return absent.length === 1 ? (absent[0] as number) : -1;
};
