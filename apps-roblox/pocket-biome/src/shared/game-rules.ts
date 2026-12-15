export const POT_COUNT = 6;
export const GROWTH_SECONDS = 10;
export const POT_LAYOUT = [
    { x: -7, z: -2.5 },
    { x: 0, z: -2.5 },
    { x: 7, z: -2.5 },
    { x: -7, z: 2.5 },
    { x: 0, z: 2.5 },
    { x: 7, z: 2.5 },
] as const;

export const MOSSLING = {
    id: "moss",
    name: "Mossling",
    palette: "fern",
    pattern: "soft",
    affinity: "shade",
    growthSeconds: GROWTH_SECONDS,
    behavior: "spreads",
} as const;

export type PotState = "empty" | "growing" | "ready";
export type Pot = { speciesId: string | undefined; plantedAt: number | undefined };
export type Session = { pots: Pot[]; compost: number; album: Record<string, number> };
export type PotStatus = { state: PotState; remainingSeconds: number };
export type SessionView = {
    potCount: number;
    growthSeconds: number;
    species: typeof MOSSLING;
    pots: Array<PotStatus & { index: number; speciesId: string | undefined }>;
    compost: number;
    album: Record<string, number>;
};
export type ActionResult =
    | { ok: true; session: Session; reason: "planted" | "harvested" }
    | { ok: false; session: Session; reason: "invalid-pot" | "invalid-time" | "unknown-species" | "pot-occupied" | "pot-empty" | "growing" };

function validPotIndex(index: number): boolean {
    return index % 1 === 0 && index >= 1 && index <= POT_COUNT;
}

function validTime(now: number): boolean {
    return now >= 0 && now - now === 0;
}

function emptyPot(): Pot {
    return { speciesId: undefined, plantedAt: undefined };
}

function copySession(session: Session): Session {
    return {
        pots: session.pots.map((pot) => ({ ...pot })),
        compost: session.compost,
        album: { ...session.album },
    };
}

export function createSession(): Session {
    const pots: Pot[] = [];
    for (let index = 0; index < POT_COUNT; index += 1) pots.push(emptyPot());
    return {
        pots,
        compost: 0,
        album: {},
    };
}

export function getPotStatus(session: Session, index: number, now: number): PotStatus | undefined {
    if (!validPotIndex(index) || !validTime(now)) return undefined;
    const pot = session.pots[index - 1];
    if (!pot || !pot.speciesId || pot.plantedAt === undefined) {
        return { state: "empty", remainingSeconds: 0 };
    }
    const elapsed = now > pot.plantedAt ? now - pot.plantedAt : 0;
    const rawRemaining = GROWTH_SECONDS - elapsed;
    const remainingSeconds = rawRemaining > 0 ? rawRemaining : 0;
    if (remainingSeconds === 0) return { state: "ready", remainingSeconds: 0 };
    const wholeSeconds = remainingSeconds - (remainingSeconds % 1);
    return { state: "growing", remainingSeconds: wholeSeconds + (remainingSeconds % 1 > 0 ? 1 : 0) };
}

export function plantSeed(session: Session, index: number, speciesId: string, now: number): ActionResult {
    if (!validPotIndex(index)) return { ok: false, session, reason: "invalid-pot" };
    if (!validTime(now)) return { ok: false, session, reason: "invalid-time" };
    if (speciesId !== MOSSLING.id) return { ok: false, session, reason: "unknown-species" };
    const status = getPotStatus(session, index, now);
    if (!status || status.state !== "empty") return { ok: false, session, reason: "pot-occupied" };
    const updatedSession = copySession(session);
    updatedSession.pots[index - 1] = { speciesId: MOSSLING.id, plantedAt: now };
    return { ok: true, session: updatedSession, reason: "planted" };
}

export function harvestPlant(session: Session, index: number, now: number): ActionResult {
    if (!validPotIndex(index)) return { ok: false, session, reason: "invalid-pot" };
    if (!validTime(now)) return { ok: false, session, reason: "invalid-time" };
    const status = getPotStatus(session, index, now);
    if (!status || status.state === "empty") return { ok: false, session, reason: "pot-empty" };
    if (status.state !== "ready") return { ok: false, session, reason: "growing" };
    const updatedSession = copySession(session);
    const pot = updatedSession.pots[index - 1];
    const speciesId = pot?.speciesId;
    if (!speciesId) return { ok: false, session, reason: "pot-empty" };
    updatedSession.pots[index - 1] = emptyPot();
    updatedSession.compost += 2;
    updatedSession.album[speciesId] = (updatedSession.album[speciesId] ?? 0) + 1;
    return { ok: true, session: updatedSession, reason: "harvested" };
}

export function restartSession(): Session {
    return createSession();
}

export function createSessionView(session: Session, now: number): SessionView {
    const pots: SessionView["pots"] = [];
    for (let index = 1; index <= POT_COUNT; index += 1) {
        const pot = session.pots[index - 1];
        if (!pot) continue;
        const status = getPotStatus(session, index, now) ?? { state: "empty" as const, remainingSeconds: 0 };
        pots.push({ index, ...status, speciesId: pot.speciesId });
    }
    return {
        potCount: POT_COUNT,
        growthSeconds: GROWTH_SECONDS,
        species: MOSSLING,
        pots,
        compost: session.compost,
        album: { ...session.album },
    };
}
