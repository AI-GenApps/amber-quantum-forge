import "./roblox-globals.js";
import { describe, expect, test } from "bun:test";

const { DECORATION_CATALOG, PLANT_CATALOG, createSession, decorateGarden, getPlantSpecies } = await import("../src/shared/game-rules");
const { catalog } = await import("../src/shared/progression-catalog");
const { restoreSession, serializeSession } = await import("../src/shared/session-persistence");
const { createRateLimitState, allowGameRequest } = await import("../src/shared/rate-limit");
const { castGardenVote, removeGardenVotes } = await import("../src/shared/social");
const { PLOT_SLOT_CAPACITY, findAvailablePlotSlot, getPlotCenter } = await import("../src/shared/plot-layout");

describe("Pocket Biome shared garden and persistent content", () => {
    test("offers eight fixed species and maps rare seeds to direct shop items", () => {
        expect(PLANT_CATALOG).toHaveLength(8);
        expect(PLANT_CATALOG.filter((species) => species.rarity === "rare").map((species) => species.id)).toEqual(["ember", "star", "pearl"]);
        expect(catalog.map((item) => item.id)).toContain("seed-pearl");
        expect(catalog.filter((item) => item.id === "seed-pearl")[0]).toMatchObject({ price: 320, defaultOwned: false });
        expect(PLANT_CATALOG.every((species) => getPlantSpecies(species.id)?.id === species.id)).toBe(true);
    });

    test("spends compost on one-time garden decorations", () => {
        let session = createSession();
        session.compost = 50;
        const decorated = decorateGarden(session, DECORATION_CATALOG[0].id);
        expect(decorated).toMatchObject({ ok: true, reason: "decorated" });
        if (!decorated.ok) return;
        session = decorated.session;
        expect(session.compost).toBe(50 - DECORATION_CATALOG[0].cost);
        expect(decorateGarden(session, DECORATION_CATALOG[0].id)).toMatchObject({ ok: false, reason: "already-owned" });
    });

    test("round-trips planted pots, album, decorations, and bounded state", () => {
        const session = createSession();
        session.pots[0] = { speciesId: "pearl", plantedAt: 100, watered: true };
        session.album.ember = 2;
        session.decorations.push("moss-mat");
        session.harvestCount = 5;
        const restored = restoreSession(serializeSession(session));
        expect(restored).toEqual(session);
        const corrupted = restoreSession({ compost: -5, pots: [{ speciesId: "unknown", plantedAt: 5 }] });
        expect(corrupted.compost).toBe(3);
        expect(corrupted.pots).toHaveLength(6);
        expect(corrupted.pots[0]).toEqual({ speciesId: undefined, plantedAt: undefined, watered: false });
    });

    test("allocates all 50 plot slots without collisions", () => {
        const occupied = new Set();
        const centers = new Set();
        for (let index = 0; index < PLOT_SLOT_CAPACITY; index += 1) {
            const slot = findAvailablePlotSlot(occupied);
            expect(slot).toBe(index);
            occupied.add(slot);
            const center = getPlotCenter(slot);
            expect(center).toBeDefined();
            centers.add(`${center.x}:${center.z}`);
        }
        expect(findAvailablePlotSlot(occupied)).toBeUndefined();
        expect(centers.size).toBe(PLOT_SLOT_CAPACITY);
        expect(getPlotCenter(50)).toBeUndefined();
    });

    test("allows one bloom vote per visitor, blocks self-votes, and clears a leaving voter", () => {
        const votes = new Map();
        expect(castGardenVote(votes, 10, 10)).toEqual({ ok: false, reason: "self-vote" });
        expect(castGardenVote(votes, 10, 20)).toEqual({ ok: true, votes: 1 });
        expect(castGardenVote(votes, 10, 20)).toEqual({ ok: false, reason: "already-voted" });
        expect(castGardenVote(votes, 11, 20)).toEqual({ ok: true, votes: 2 });
        expect(removeGardenVotes(votes, 10)).toEqual([{ ownerUserId: 20, votes: 1 }]);
    });

    test("rate limits player and server actions over a rolling window", () => {
        const state = createRateLimitState();
        for (let index = 0; index < 14; index += 1) expect(allowGameRequest(state, 1, index / 10)).toBe(true);
        expect(allowGameRequest(state, 1, 2)).toBe(false);
        expect(allowGameRequest(state, 1, 10)).toBe(true);
    });
});
