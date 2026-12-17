export const SLOT_ORDER = ["top", "bottom", "shoes", "bag", "hat", "accessory"] as const;

export type OutfitSlot = (typeof SLOT_ORDER)[number];
export type PieceId = string;
export type ColourName = "white" | "sky" | "grey" | "cream" | "orange" | "navy" | "black" | "tan" | "mint";
export type Outfit = Partial<Record<OutfitSlot, PieceId>>;
export type OutfitPiece = {
    id: PieceId;
    name: string;
    slot: OutfitSlot;
    colour: ColourName;
    era: "50s" | "70s" | "90s" | "now";
    formality: number;
    warmth: number;
    price: number;
    shade?: boolean;
    waterproof?: boolean;
    absence?: boolean;
};

export type ChallengeRule =
    | { kind: "max-warmth"; value: number; label: string }
    | { kind: "needs-shade"; label: string }
    | { kind: "needs-colour"; value: ColourName; label: string }
    | { kind: "minimum-polished"; value: number; label: string };

export type Challenge = {
    id: string;
    title: string;
    client: string;
    brief: string;
    rules: readonly [ChallengeRule, ChallengeRule];
};
