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

export const CHALLENGES: readonly Challenge[] = [
    {
        id: "riv-01",
        title: "Harbour Lunch",
        client: "Mireille Vasseur",
        brief: "Sunny lunch on the quay. Keep it airy, with shade.",
        rules: [
            { kind: "max-warmth", value: 2, label: "Warmth 2 max" },
            { kind: "needs-shade", label: "Shade" },
        ],
    },
    {
        id: "riv-02",
        title: "Provençal Market",
        client: "Camille Rosier",
        brief: "A light market morning. Add orange to the look.",
        rules: [
            { kind: "max-warmth", value: 3, label: "Warmth 3 max" },
            { kind: "needs-colour", value: "orange", label: "Orange" },
        ],
    },
    {
        id: "riv-03",
        title: "Blue-Hour Supper",
        client: "Simone Laurent",
        brief: "Blue-hour marina supper. Four polished pieces, light layers.",
        rules: [
            { kind: "max-warmth", value: 2, label: "Warmth 2 max" },
            { kind: "minimum-polished", value: 4, label: "Polished 4+" },
        ],
    },
];

export const CHALLENGE = CHALLENGES[0];

export function nextChallengeIndex(currentIndex: number): number {
    let challengeCount = 0;
    for (const challenge of CHALLENGES) {
        if (challenge) challengeCount += 1;
    }
    if (challengeCount === 0 || currentIndex < 0 || currentIndex >= challengeCount - 1) return 0;
    return currentIndex + 1;
}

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
    ruleChecks: readonly [boolean, boolean];
    harmony: number;
    stars: number;
};

export type GameSnapshot = {
    challenge: Challenge;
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

function rulePasses(
    rule: ChallengeRule,
    selectedPieces: readonly OutfitPiece[],
    warmth: number,
    complete: boolean,
): boolean {
    if (!complete) return false;
    switch (rule.kind) {
        case "max-warmth":
            return warmth <= rule.value;
        case "needs-shade":
            return selectedPieces.some((piece) => piece.shade === true);
        case "needs-colour":
            return selectedPieces.some((piece) => piece.colour === rule.value);
        case "minimum-polished": {
            let polished = 0;
            for (const piece of selectedPieces) {
                if (piece.formality >= 3) polished += 1;
            }
            return polished >= rule.value;
        }
    }
}

export function scoreOutfit(outfit: Outfit, challenge: Challenge = CHALLENGE): OutfitScore {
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
    const firstCheck = rulePasses(challenge.rules[0], selectedPieces, warmth, complete);
    const secondCheck = rulePasses(challenge.rules[1], selectedPieces, warmth, complete);
    const ruleChecks: readonly [boolean, boolean] = [firstCheck, secondCheck];
    const warmthRule = challenge.rules.find((rule) => rule.kind === "max-warmth");
    const warmthOk = complete && (!warmthRule || warmth <= warmthRule.value);
    const rulesMet = (firstCheck ? 1 : 0) + (secondCheck ? 1 : 0);
    const harmony = complete ? harmonyScore(selectedPieces.filter((piece) => !piece.absence)) : 0;
    let stars = 0;
    if (complete && rulesMet >= 1) stars = rulesMet === 2 && harmony >= 70 ? 3 : rulesMet;

    return { complete, filled, warmth, warmthOk, hasShade, rulesMet, ruleChecks, harmony, stars };
}
