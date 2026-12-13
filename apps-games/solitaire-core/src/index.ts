export const version = "0.0.0";
export const GAME_ID = "solitaire";

export const VARIANT_IDS = ["klondike", "spider", "freecell"] as const;
export type VariantId = (typeof VARIANT_IDS)[number];
