/** 88 cards: four colours of twenty, then four Any and four Any +3. */
export const DECK = 88;
export const COLORS = 4;

export type Kind = "number" | "skip" | "return" | "add2" | "any" | "any3";

export interface Face {
  kind: Kind;
  /** Null for an Any card. */
  color: number | null;
  /** 1 to 8 for a number card, else 0. */
  value: number;
}

export const FACES: readonly Face[] = Array.from({ length: DECK }, (_, id): Face => {
  if (id >= 80) return { kind: id < 84 ? "any" : "any3", color: null, value: 0 };
  const color = Math.floor(id / 20),
    i = id % 20;
  if (i < 16) return { kind: "number", color, value: (i >> 1) + 1 };
  return { kind: i === 16 ? "skip" : i === 17 ? "return" : "add2", color, value: 0 };
});

export const face = (card: number) => FACES[card] as Face;

export const isAny = (card: number) => card >= 80;

/** What a card costs the player still holding it. */
export function worth(card: number) {
  const { kind, value } = face(card);
  return kind === "number" ? value : kind === "any" || kind === "any3" ? 20 : 10;
}
