import { CHALLENGE, CHALLENGES } from "./brief-catalog";
import { PIECES } from "./wardrobe-catalog";
import {
    SLOT_ORDER,
    type Challenge,
    type ChallengeRule,
    type Outfit,
    type OutfitPiece,
    type OutfitSlot,
} from "./content-types";

export { CHALLENGE, CHALLENGES, PIECES, SLOT_ORDER };
export type {
    Challenge,
    ChallengeRule,
    ColourName,
    Outfit,
    OutfitPiece,
    OutfitSlot,
    PieceId,
} from "./content-types";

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

const HUE_ORDER = ["red", "orange", "yellow", "lime", "green", "mint", "teal", "sky", "blue", "violet", "magenta", "pink"];
const NEUTRALS = ["black", "white", "cream", "grey", "navy", "tan"];
const ERA_ORDER = ["50s", "70s", "90s", "now"] as const;

export function nextChallengeIndex(currentIndex: number): number {
    const challengeCount = CHALLENGES.size();
    if (challengeCount === 0 || currentIndex < 0 || currentIndex >= challengeCount - 1) return 0;
    return currentIndex + 1;
}

export function getPiecesForSlot(slot: OutfitSlot): OutfitPiece[] {
    return PIECES.filter((piece) => piece.slot === slot);
}

export function choosePiece(outfit: Outfit, slot: OutfitSlot, pieceId: string): Outfit | undefined {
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
    for (const piece of pieces) {
        const hue = HUE_ORDER.indexOf(piece.colour);
        if (hue >= 0 && !hues.includes(hue)) hues.push(hue);
    }
    const hueCount = hues.size();
    hues.sort((left, right) => left < right);
    if (hueCount === 0) return 34;
    if (hueCount === 1) return 40;
    if (hueCount === 2) {
        const gap = distance(hues[0] ?? 0, hues[1] ?? 0);
        if (gap <= 2 || gap === 6) return 40;
        if (gap === 4) return 32;
        return 20;
    }
    if (hueCount === 3) {
        let allFourApart = true;
        let allClose = true;
        for (let left = 0; left < hueCount; left += 1) {
            for (let right = left + 1; right < hueCount; right += 1) {
                const gap = distance(hues[left] ?? 0, hues[right] ?? 0);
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

function rulePasses(rule: ChallengeRule, pieces: readonly OutfitPiece[], warmth: number, complete: boolean): boolean {
    if (!complete) return false;
    switch (rule.kind) {
        case "max-warmth":
            return warmth <= rule.value;
        case "needs-shade":
            return pieces.some((piece) => piece.shade === true);
        case "needs-colour":
            return pieces.some((piece) => piece.colour === rule.value);
        case "minimum-polished": {
            let polished = 0;
            for (const piece of pieces) if (piece.formality >= 3) polished += 1;
            return polished >= rule.value;
        }
    }
}

export function scoreOutfit(outfit: Outfit, challenge: Challenge = CHALLENGE): OutfitScore {
    const selectedPieces: OutfitPiece[] = [];
    let warmth = 0;
    let hasShade = false;
    for (const slot of SLOT_ORDER) {
        const piece = PIECES.find((candidate) => candidate.id === outfit[slot] && candidate.slot === slot);
        if (!piece) continue;
        selectedPieces.push(piece);
        warmth += piece.warmth;
        hasShade = hasShade || piece.shade === true;
    }
    const filled = selectedPieces.size();
    const complete = filled === SLOT_ORDER.size();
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

export function validateGameContent(): string[] {
    const errors: string[] = [];
    const pieceIds = new Set<string>();
    for (const piece of PIECES) {
        if (pieceIds.has(piece.id)) errors.push(`duplicate-piece:${piece.id}`);
        pieceIds.add(piece.id);
        if (piece.name === "" || piece.price < 0 || piece.warmth < 0 || piece.formality < 1 || piece.formality > 5) errors.push(`invalid-piece:${piece.id}`);
    }
    for (const slot of SLOT_ORDER) {
        if (getPiecesForSlot(slot).size() < 4) errors.push(`thin-wardrobe:${slot}`);
    }
    const challengeIds = new Set<string>();
    for (const challenge of CHALLENGES) {
        if (challengeIds.has(challenge.id)) errors.push(`duplicate-brief:${challenge.id}`);
        challengeIds.add(challenge.id);
        if (challenge.title === "" || challenge.brief === "" || challenge.rules.size() !== 2) errors.push(`invalid-brief:${challenge.id}`);
    }
    return errors;
}
