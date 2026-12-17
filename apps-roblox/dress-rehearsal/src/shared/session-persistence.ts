import { CHALLENGES, PIECES, SLOT_ORDER, scoreOutfit, type GameSnapshot, type Outfit, type OutfitScore } from "./game-rules";
import type { JsonObject } from "./progression";

export type DressSession = {
    challengeIndex: number;
    outfit: Outfit;
    result: OutfitScore | undefined;
    challengeStars: Record<string, number>;
};

function safeInteger(value: unknown, minimum: number, maximum: number): number | undefined {
    if (!typeIs(value, "number") || value - value !== 0 || value % 1 !== 0) return undefined;
    if (value < minimum || value > maximum) return undefined;
    return value;
}

function copyOutfit(value: unknown): Outfit {
    if (!typeIs(value, "table")) return {};
    const source = value as Record<string, unknown>;
    const outfit: Outfit = {};
    for (const slot of SLOT_ORDER) {
        const id = source[slot];
        if (!typeIs(id, "string")) continue;
        const piece = PIECES.find((candidate) => candidate.id === id && candidate.slot === slot);
        if (piece) outfit[slot] = piece.id;
    }
    return outfit;
}

function copyChallengeStars(value: unknown): Record<string, number> {
    if (!typeIs(value, "table")) return {};
    const source = value as Record<string, unknown>;
    const stars: Record<string, number> = {};
    for (const challenge of CHALLENGES) {
        const score = safeInteger(source[challenge.id], 0, 3);
        if (score !== undefined && score > 0) stars[challenge.id] = score;
    }
    return stars;
}

export function createDressSession(challengeIndex = 0, challengeStars: Record<string, number> = {}): DressSession {
    return { challengeIndex, outfit: {}, result: undefined, challengeStars: { ...challengeStars } };
}

export function restoreDressSession(value: unknown): DressSession {
    if (!typeIs(value, "table")) return createDressSession();
    const source = value as Record<string, unknown>;
    const challengeIndex = safeInteger(source.challengeIndex, 0, CHALLENGES.size() - 1) ?? 0;
    return {
        challengeIndex,
        outfit: copyOutfit(source.outfit),
        result: source.submitted === true ? scoreOutfit(copyOutfit(source.outfit), CHALLENGES[challengeIndex] ?? CHALLENGES[0]) : undefined,
        challengeStars: copyChallengeStars(source.challengeStars),
    };
}

export function serializeDressSession(session: DressSession): JsonObject {
    const outfit: JsonObject = {};
    for (const slot of SLOT_ORDER) {
        const pieceId = session.outfit[slot];
        if (pieceId) outfit[slot] = pieceId;
    }
    const challengeStars: JsonObject = { ...session.challengeStars };
    return {
        challengeIndex: session.challengeIndex,
        outfit,
        submitted: session.result !== undefined,
        challengeStars,
    };
}

export function sumChallengeStars(challengeStars: Record<string, number>): number {
    let total = 0;
    for (const challenge of CHALLENGES) total += challengeStars[challenge.id] ?? 0;
    return total;
}

export function snapshotFromSession(session: DressSession): GameSnapshot {
    const challenge = CHALLENGES[session.challengeIndex];
    if (!challenge) return snapshotFromSession(createDressSession());
    return {
        challenge,
        slots: SLOT_ORDER,
        choices: {
            top: PIECES.filter((piece) => piece.slot === "top"),
            bottom: PIECES.filter((piece) => piece.slot === "bottom"),
            shoes: PIECES.filter((piece) => piece.slot === "shoes"),
            bag: PIECES.filter((piece) => piece.slot === "bag"),
            hat: PIECES.filter((piece) => piece.slot === "hat"),
            accessory: PIECES.filter((piece) => piece.slot === "accessory"),
        },
        look: { ...session.outfit },
        metrics: scoreOutfit(session.outfit, challenge),
        result: session.result,
    };
}
