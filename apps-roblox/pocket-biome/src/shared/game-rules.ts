export const POT_COUNT = 6;
export const POT_LAYOUT = [
    { x: -4.7, z: -3 },
    { x: 0, z: -3 },
    { x: 4.7, z: -3 },
    { x: -4.7, z: 3 },
    { x: 0, z: 3 },
    { x: 4.7, z: 3 },
] as const;

export const PLANT_CATALOG = [
    { id: "moss", name: "Mossling", rarity: "common", growthSeconds: 12, seedCost: 0, compostReward: 2, leafStyle: "fern", bloomStyle: "buttercup" },
    { id: "sun", name: "Sunbud", rarity: "common", growthSeconds: 15, seedCost: 2, compostReward: 3, leafStyle: "lime", bloomStyle: "sun" },
    { id: "moon", name: "Moonbell", rarity: "uncommon", growthSeconds: 18, seedCost: 3, compostReward: 4, leafStyle: "sage", bloomStyle: "moon" },
    { id: "rose", name: "Rosebud", rarity: "uncommon", growthSeconds: 20, seedCost: 4, compostReward: 5, leafStyle: "mint", bloomStyle: "rose" },
    { id: "dew", name: "Dewdrop Lily", rarity: "uncommon", growthSeconds: 22, seedCost: 5, compostReward: 6, leafStyle: "silver", bloomStyle: "lily" },
    { id: "ember", name: "Ember Poppy", rarity: "rare", growthSeconds: 24, seedCost: 7, compostReward: 8, leafStyle: "copper", bloomStyle: "poppy" },
    { id: "star", name: "Starbell", rarity: "rare", growthSeconds: 27, seedCost: 9, compostReward: 10, leafStyle: "indigo", bloomStyle: "star" },
    { id: "pearl", name: "Pearl Orchid", rarity: "rare", growthSeconds: 30, seedCost: 11, compostReward: 12, leafStyle: "jade", bloomStyle: "orchid" },
] as const;

let plantCount = 0;
PLANT_CATALOG.forEach(() => {
    plantCount += 1;
});
export const PLANT_COUNT = plantCount;
export const STARTING_COMPOST = 3;
export const WATER_COST = 1;
export const WATER_GROWTH_BONUS = 4;
export const DECORATION_CATALOG = [
    { id: "sun-chime", name: "Sun Chime", cost: 8 },
    { id: "moss-mat", name: "Moss Mat", cost: 12 },
    { id: "moon-lantern", name: "Moon Lantern", cost: 16 },
] as const;
export const MOSSLING = PLANT_CATALOG[0];

export type PlantSpecies = (typeof PLANT_CATALOG)[number];
export type PlantId = PlantSpecies["id"];
export type PotState = "empty" | "growing" | "ready";
export type Pot = { speciesId: PlantId | undefined; plantedAt: number | undefined; watered: boolean };
export type Session = { pots: Pot[]; compost: number; album: Record<string, number>; decorations: string[]; harvestCount: number };
export type PotStatus = { state: PotState; remainingSeconds: number; watered: boolean };
export type SessionView = {
    potCount: number;
    species: typeof PLANT_CATALOG;
    pots: Array<PotStatus & { index: number; speciesId: PlantId | undefined }>;
    compost: number;
    album: Record<string, number>;
    decorations: readonly string[];
};
export type ActionResult =
    | { ok: true; session: Session; reason: "planted" | "watered" | "harvested" | "decorated" }
    | {
          ok: false;
          session: Session;
          reason:
              | "invalid-pot"
              | "invalid-time"
              | "unknown-species"
              | "pot-occupied"
              | "pot-empty"
              | "growing"
              | "not-growing"
              | "already-watered"
              | "insufficient-compost"
              | "unknown-decoration"
              | "already-owned";
      };

function validPotIndex(index: number): boolean {
    return index % 1 === 0 && index >= 1 && index <= POT_COUNT;
}

function validTime(now: number): boolean {
    return now >= 0 && now - now === 0;
}

function emptyPot(): Pot {
    return { speciesId: undefined, plantedAt: undefined, watered: false };
}

function copySession(session: Session): Session {
    return {
        pots: session.pots.map((pot) => ({ ...pot })),
        compost: session.compost,
        album: { ...session.album },
        decorations: [...session.decorations],
        harvestCount: session.harvestCount,
    };
}

export function getPlantSpecies(speciesId: string | undefined): PlantSpecies | undefined {
    return PLANT_CATALOG.find((species) => species.id === speciesId);
}

export function createSession(): Session {
    const pots: Pot[] = [];
    for (let index = 0; index < POT_COUNT; index += 1) pots.push(emptyPot());
    return { pots, compost: STARTING_COMPOST, album: {}, decorations: [], harvestCount: 0 };
}

export function decorateGarden(session: Session, decorationId: string): ActionResult {
    const decoration = DECORATION_CATALOG.find((entry) => entry.id === decorationId);
    if (!decoration) return { ok: false, session, reason: "unknown-decoration" };
    if (session.decorations.includes(decoration.id)) return { ok: false, session, reason: "already-owned" };
    if (session.compost < decoration.cost) return { ok: false, session, reason: "insufficient-compost" };
    const updatedSession = copySession(session);
    updatedSession.compost -= decoration.cost;
    updatedSession.decorations.push(decoration.id);
    return { ok: true, session: updatedSession, reason: "decorated" };
}

export function getPotStatus(session: Session, index: number, now: number): PotStatus | undefined {
    if (!validPotIndex(index) || !validTime(now)) return undefined;
    const pot = session.pots[index - 1];
    const species = getPlantSpecies(pot?.speciesId);
    if (!pot || !species || pot.plantedAt === undefined) return { state: "empty", remainingSeconds: 0, watered: false };
    const elapsed = now > pot.plantedAt ? now - pot.plantedAt : 0;
    const bonus = pot.watered ? WATER_GROWTH_BONUS : 0;
    const rawRemaining = species.growthSeconds - elapsed - bonus;
    const remaining = rawRemaining > 0 ? rawRemaining : 0;
    const wholeSeconds = remaining - (remaining % 1);
    const remainingSeconds = wholeSeconds + (remaining % 1 > 0 ? 1 : 0);
    return {
        state: remainingSeconds === 0 ? "ready" : "growing",
        remainingSeconds,
        watered: pot.watered,
    };
}

export function plantSeed(session: Session, index: number, speciesId: string, now: number): ActionResult {
    if (!validPotIndex(index)) return { ok: false, session, reason: "invalid-pot" };
    if (!validTime(now)) return { ok: false, session, reason: "invalid-time" };
    const species = getPlantSpecies(speciesId);
    if (!species) return { ok: false, session, reason: "unknown-species" };
    const status = getPotStatus(session, index, now);
    if (!status || status.state !== "empty") return { ok: false, session, reason: "pot-occupied" };
    if (session.compost < species.seedCost) return { ok: false, session, reason: "insufficient-compost" };
    const updatedSession = copySession(session);
    updatedSession.pots[index - 1] = { speciesId: species.id, plantedAt: now, watered: false };
    updatedSession.compost -= species.seedCost;
    return { ok: true, session: updatedSession, reason: "planted" };
}

export function waterPlant(session: Session, index: number, now: number): ActionResult {
    if (!validPotIndex(index)) return { ok: false, session, reason: "invalid-pot" };
    if (!validTime(now)) return { ok: false, session, reason: "invalid-time" };
    const status = getPotStatus(session, index, now);
    if (!status || status.state === "empty") return { ok: false, session, reason: "pot-empty" };
    if (status.state !== "growing") return { ok: false, session, reason: "not-growing" };
    if (status.watered) return { ok: false, session, reason: "already-watered" };
    if (session.compost < WATER_COST) return { ok: false, session, reason: "insufficient-compost" };
    const updatedSession = copySession(session);
    const pot = updatedSession.pots[index - 1];
    if (!pot) return { ok: false, session, reason: "pot-empty" };
    pot.watered = true;
    updatedSession.compost -= WATER_COST;
    return { ok: true, session: updatedSession, reason: "watered" };
}

export function harvestPlant(session: Session, index: number, now: number): ActionResult {
    if (!validPotIndex(index)) return { ok: false, session, reason: "invalid-pot" };
    if (!validTime(now)) return { ok: false, session, reason: "invalid-time" };
    const status = getPotStatus(session, index, now);
    if (!status || status.state === "empty") return { ok: false, session, reason: "pot-empty" };
    if (status.state !== "ready") return { ok: false, session, reason: "growing" };
    const updatedSession = copySession(session);
    const pot = updatedSession.pots[index - 1];
    const species = getPlantSpecies(pot?.speciesId);
    if (!pot || !species) return { ok: false, session, reason: "pot-empty" };
    updatedSession.pots[index - 1] = emptyPot();
    updatedSession.compost += species.compostReward;
    updatedSession.album[species.id] = (updatedSession.album[species.id] ?? 0) + 1;
    updatedSession.harvestCount += 1;
    return { ok: true, session: updatedSession, reason: "harvested" };
}

export function createSessionView(session: Session, now: number): SessionView {
    const pots: SessionView["pots"] = [];
    for (let index = 1; index <= POT_COUNT; index += 1) {
        const pot = session.pots[index - 1];
        if (!pot) continue;
        const status = getPotStatus(session, index, now) ?? { state: "empty" as const, remainingSeconds: 0, watered: false };
        pots.push({ index, ...status, speciesId: pot.speciesId });
    }
    return { potCount: POT_COUNT, species: PLANT_CATALOG, pots, compost: session.compost, album: { ...session.album }, decorations: [...session.decorations] };
}
