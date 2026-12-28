import {
    createSession,
    DECORATION_CATALOG,
    getPlantSpecies,
    POT_COUNT,
    type PlantId,
    type Session,
} from "./game-rules";
import type { JsonValue } from "./progression";

function objectValue(value: unknown): Record<string, unknown> | undefined {
    if (!typeIs(value, "table")) return undefined;
    return value as Record<string, unknown>;
}

function nonnegativeInteger(value: unknown, fallback: number): number {
    return typeIs(value, "number") && value % 1 === 0 && value >= 0 && value <= 2_147_483_647 ? value : fallback;
}

function validPlantId(value: unknown): value is PlantId {
    return typeIs(value, "string") && getPlantSpecies(value) !== undefined;
}

function tableLength(value: unknown): number {
    if (!typeIs(value, "table")) return 0;
    return (value as unknown[]).size();
}

function finiteNumber(value: unknown): value is number {
    return typeIs(value, "number") && value - value === 0;
}

export function restoreSession(value: unknown): Session {
    const session = createSession();
    const saved = objectValue(value);
    if (!saved) return session;
    session.compost = nonnegativeInteger(saved.compost, session.compost);
    session.harvestCount = nonnegativeInteger(saved.harvestCount, 0);
    const album = objectValue(saved.album);
    if (album) {
        for (const [plantId, count] of pairs(album)) {
            if (typeIs(plantId, "string") && validPlantId(plantId)) session.album[plantId] = nonnegativeInteger(count, 0);
        }
    }
    const decorationCount = tableLength(saved.decorations);
    if (decorationCount > 0) {
        const decorations = saved.decorations as unknown[];
        const restored: string[] = [];
        for (let index = 0; index < decorationCount; index += 1) {
            const id = decorations[index];
            if (typeIs(id, "string") && DECORATION_CATALOG.some((decoration) => decoration.id === id)) restored.push(id);
        }
        session.decorations = restored;
    }
    if (tableLength(saved.pots) > 0) {
        const savedPots = saved.pots as unknown[];
        for (let index = 0; index < POT_COUNT; index += 1) {
            const pot = objectValue(savedPots[index]);
            if (!pot || !validPlantId(pot.speciesId) || !finiteNumber(pot.plantedAt)) continue;
            session.pots[index] = {
                speciesId: pot.speciesId,
                plantedAt: math.max(0, pot.plantedAt),
                watered: pot.watered === true,
            };
        }
    }
    return session;
}

export function serializeSession(session: Session): JsonValue {
    return {
        compost: session.compost,
        harvestCount: session.harvestCount,
        album: { ...session.album },
        decorations: [...session.decorations],
        pots: session.pots.map((pot) => ({
            speciesId: pot.speciesId ?? "",
            plantedAt: pot.plantedAt ?? -1,
            watered: pot.watered,
        })),
    };
}
