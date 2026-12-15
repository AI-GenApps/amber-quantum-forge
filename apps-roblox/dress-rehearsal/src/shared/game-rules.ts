export const SLOT_ORDER = ["top", "bottom", "shoes", "bag", "hat", "accessory"] as const;

export type OutfitSlot = (typeof SLOT_ORDER)[number];
export type PieceId = string;
export type Outfit = Partial<Record<OutfitSlot, PieceId>>;
export type OutfitPiece = {
    id: PieceId;
    name: string;
    slot: OutfitSlot;
    colour: string;
    era: "50s" | "70s" | "90s" | "now";
    formality: number;
    warmth: number;
    price: number;
    shade?: boolean;
    waterproof?: boolean;
    absence?: boolean;
};

export const CHALLENGE = {
    id: "riv-01",
    title: "Harbour Lunch",
    client: "Mireille Vasseur",
    brief: "Lunch on the quay and the sun does not forgive. Keep it airy and shaded.",
    rules: ["warmth-max:2", "needs-feature:shade"] as const,
};

export const PIECES: readonly OutfitPiece[] = [
    { id: "item-riviera-1", name: "Breton Stripe Tee", slot: "top", colour: "white", era: "now", formality: 2, warmth: 1, price: 38 },
    { id: "item-riviera-2", name: "Sky Camp-Collar Shirt", slot: "top", colour: "sky", era: "50s", formality: 3, warmth: 0, price: 54 },
    { id: "item-rainy-city-3", name: "Grey Wool Jumper", slot: "top", colour: "grey", era: "90s", formality: 2, warmth: 2, price: 64 },
    { id: "item-riviera-3", name: "Cream Linen Trousers", slot: "bottom", colour: "cream", era: "now", formality: 3, warmth: 1, price: 72 },
    { id: "item-riviera-4", name: "Orange Wrap Skirt", slot: "bottom", colour: "orange", era: "50s", formality: 3, warmth: 0, price: 60 },
    { id: "item-rainy-city-4", name: "Navy Pleated Trousers", slot: "bottom", colour: "navy", era: "now", formality: 4, warmth: 2, price: 88 },
    { id: "item-riviera-5", name: "White Rope Espadrilles", slot: "shoes", colour: "white", era: "now", formality: 2, warmth: 0, price: 44 },
    { id: "item-rainy-city-5", name: "Black Rubber Boots", slot: "shoes", colour: "black", era: "now", formality: 2, warmth: 2, price: 110 },
    { id: "item-riviera-6", name: "Straw Basket Tote", slot: "bag", colour: "tan", era: "now", formality: 1, warmth: 0, price: 52 },
    { id: "item-rainy-city-6", name: "Mint Waxed Satchel", slot: "bag", colour: "mint", era: "now", formality: 2, warmth: 0, price: 78 },
    { id: "item-riviera-7", name: "Wide-Brim Sun Hat", slot: "hat", colour: "cream", era: "50s", formality: 3, warmth: 0, price: 46, shade: true },
    { id: "roblox-no-hat", name: "Leave hat empty", slot: "hat", colour: "white", era: "now", formality: 1, warmth: 0, price: 0, absence: true },
    { id: "item-riviera-8", name: "Cat-Eye Sunglasses", slot: "accessory", colour: "black", era: "50s", formality: 3, warmth: 0, price: 68, shade: true },
    { id: "item-rainy-city-8", name: "Black Compact Umbrella", slot: "accessory", colour: "black", era: "now", formality: 3, warmth: 0, price: 42, waterproof: true },
    { id: "roblox-no-accessory", name: "Skip accessory", slot: "accessory", colour: "white", era: "now", formality: 1, warmth: 0, price: 0, absence: true },
];

const HUE_ORDER = ["red", "orange", "yellow", "lime", "green", "mint", "teal", "sky", "blue", "violet", "magenta", "pink"];
const NEUTRALS = ["black", "white", "cream", "grey", "navy", "tan"];
const ERA_ORDER = ["50s", "70s", "90s", "now"] as const;

export type OutfitScore = {
    complete: boolean;
    filled: number;
    warmth: number;
    warmthOk: boolean;
    hasShade: boolean;
    rulesMet: number;
    harmony: number;
    stars: number;
};

export type GameSnapshot = {
    challenge: typeof CHALLENGE;
    slots: typeof SLOT_ORDER;
    choices: Record<OutfitSlot, OutfitPiece[]>;
    look: Outfit;
    metrics: OutfitScore;
    result: OutfitScore | undefined;
};

export type GameResponse = { ok: boolean; state: GameSnapshot; error: string | undefined };

export function getPiecesForSlot(slot: OutfitSlot): OutfitPiece[] {
    return PIECES.filter((piece) => piece.slot === slot);
}

export function choosePiece(outfit: Outfit, slot: OutfitSlot, pieceId: PieceId): Outfit | undefined {
    const piece = PIECES.find((candidate) => candidate.id === pieceId);
    if (!piece || piece.slot !== slot) return undefined;
    return { ...outfit, [slot]: piece.id };
}

function distance(left: number, right: number): number {
    const gap = left > right ? left - right : right - left;
    return gap < 12 - gap ? gap : 12 - gap;
}

function colourHarmony(pieces: readonly OutfitPiece[]): number {
    const hues: number[] = [];
    let hueCount = 0;
    for (const piece of pieces) {
        const hue = HUE_ORDER.indexOf(piece.colour);
        if (hue >= 0 && !hues.includes(hue)) {
            hues.push(hue);
            hueCount += 1;
        }
    }
    hues.sort((left, right) => left < right);

    if (hueCount === 0) return 34;
    if (hueCount === 1) return 40;
    if (hueCount === 2) {
        const gap = distance(hues[0], hues[1]);
        if (gap <= 2 || gap === 6) return 40;
        if (gap === 4) return 32;
        return 20;
    }
    if (hueCount === 3) {
        let allFourApart = true;
        let allClose = true;
        for (let left = 0; left < hueCount; left += 1) {
            for (let right = left + 1; right < hueCount; right += 1) {
                const gap = distance(hues[left], hues[right]);
                allFourApart = allFourApart && gap === 4;
                allClose = allClose && gap <= 3;
            }
        }
        return allFourApart || allClose ? 36 : 16;
    }
    return 4;
}

function spread(values: readonly number[]): number {
    let minimum = 100;
    let maximum = -100;
    for (const value of values) {
        if (value < minimum) minimum = value;
        if (value > maximum) maximum = value;
    }
    return maximum - minimum;
}

function harmonyScore(pieces: readonly OutfitPiece[]): number {
    const neutrals = pieces.some((piece) => NEUTRALS.includes(piece.colour));
    const formality = pieces.map((piece) => piece.formality);
    const eras = pieces.map((piece) => ERA_ORDER.indexOf(piece.era));
    const warmth = pieces.map((piece) => piece.warmth);
    const formalitySpread = spread(formality);
    const eraSpread = spread(eras);
    const warmthSpread = spread(warmth);
    const formalityScore = formalitySpread <= 1 ? 20 : formalitySpread === 2 ? 14 : formalitySpread === 3 ? 6 : 0;
    const eraScore = eraSpread <= 1 ? 15 : eraSpread === 2 ? 10 : 4;
    const warmthScore = warmthSpread <= 1 ? 15 : warmthSpread === 2 ? 10 : 4;
    return colourHarmony(pieces) + (neutrals ? 10 : 0) + formalityScore + eraScore + warmthScore;
}

export function scoreOutfit(outfit: Outfit): OutfitScore {
    const selectedPieces: OutfitPiece[] = [];
    let warmth = 0;
    let hasShade = false;
    let filled = 0;

    for (const slot of SLOT_ORDER) {
        const piece = PIECES.find((candidate) => candidate.id === outfit[slot] && candidate.slot === slot);
        if (!piece) continue;
        selectedPieces.push(piece);
        warmth += piece.warmth;
        hasShade = hasShade || piece.shade === true;
        filled += 1;
    }

    const complete = filled === 6;
    const warmthOk = complete && warmth <= 2;
    const rulesMet = (warmthOk ? 1 : 0) + (complete && hasShade ? 1 : 0);
    const harmony = complete ? harmonyScore(selectedPieces.filter((piece) => !piece.absence)) : 0;
    let stars = 0;
    if (complete && rulesMet >= 1) stars = rulesMet === 2 && harmony >= 70 ? 3 : rulesMet;

    return { complete, filled, warmth, warmthOk, hasShade, rulesMet, harmony, stars };
}
