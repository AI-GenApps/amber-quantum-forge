import "./roblox-globals.js";
import { describe, expect, test } from "bun:test";

import {
    createSession,
    createSessionView,
    getPlantSpecies,
    getPotStatus,
    harvestPlant,
    PLANT_COUNT,
    plantSeed,
    waterPlant,
    WATER_COST,
    WATER_GROWTH_BONUS,
} from "../src/shared/game-rules";
import { nextCompletionRetryDelay } from "../src/shared/retry-policy";

describe("Pocket Biome garden session", () => {
    test("retries a failed completion check with bounded backoff", () => {
        expect(nextCompletionRetryDelay(undefined)).toBe(1);
        expect(nextCompletionRetryDelay(1)).toBe(2);
        expect(nextCompletionRetryDelay(2)).toBe(4);
        expect(nextCompletionRetryDelay(4)).toBe(8);
        expect(nextCompletionRetryDelay(8)).toBe(8);
        expect(nextCompletionRetryDelay(16)).toBe(8);
    });

    test("starts a private session with six pots and eight fixed collectible flowers", () => {
        const session = createSession();
        const view = createSessionView(session, 100);
        expect(view.potCount).toBe(6);
        expect(view.pots).toHaveLength(6);
        expect(view.pots.every((pot) => pot.state === "empty")).toBe(true);
        expect(view.compost).toBe(3);
        expect(PLANT_COUNT).toBe(8);
        expect(view.species.map((species) => species.id)).toEqual(["moss", "sun", "moon", "rose", "dew", "ember", "star", "pearl"]);
        expect(new Set(view.species.map((species) => species.id)).size).toBe(8);
        expect(getPlantSpecies("moon")?.name).toBe("Moonbell");
    });

    test("spends compost on seeds and awards species-specific harvest compost", () => {
        const session = createSession();
        const planted = plantSeed(session, 1, "sun", 100);
        expect(planted).toMatchObject({ ok: true, reason: "planted" });
        if (!planted.ok) return;
        expect(planted.session.compost).toBe(1);
        expect(session.compost).toBe(3);
        expect(getPotStatus(planted.session, 1, 114)).toMatchObject({ state: "growing", remainingSeconds: 1 });
        expect(getPotStatus(planted.session, 1, 115)).toMatchObject({ state: "ready", remainingSeconds: 0 });

        const harvested = harvestPlant(planted.session, 1, 115);
        expect(harvested).toMatchObject({ ok: true, reason: "harvested" });
        if (!harvested.ok) return;
        expect(harvested.session.compost).toBe(4);
        expect(harvested.session.album.sun).toBe(1);
        expect(getPotStatus(harvested.session, 1, 115)).toMatchObject({ state: "empty" });
    });

    test("rejects unknown seeds, unaffordable seeds, occupied pots, and invalid time", () => {
        const session = createSession();
        expect(plantSeed(session, 1, "starlight", 100)).toMatchObject({ ok: false, reason: "unknown-species" });
        expect(plantSeed(session, 1, "rose", 100)).toMatchObject({ ok: false, reason: "insufficient-compost" });
        expect(plantSeed(session, 7, "moss", 100)).toMatchObject({ ok: false, reason: "invalid-pot" });
        expect(plantSeed(session, 1, "moss", Number.POSITIVE_INFINITY)).toMatchObject({ ok: false, reason: "invalid-time" });
        const planted = plantSeed(session, 1, "moss", 100);
        expect(planted.ok).toBe(true);
        if (!planted.ok) return;
        expect(plantSeed(planted.session, 1, "moss", 101)).toMatchObject({ ok: false, reason: "pot-occupied" });
        expect(getPotStatus(planted.session, 2, 101)?.state).toBe("empty");
    });

    test("watering spends compost once and advances growth by four seconds", () => {
        const planted = plantSeed(createSession(), 1, "sun", 100);
        expect(planted.ok).toBe(true);
        if (!planted.ok) return;
        const watered = waterPlant(planted.session, 1, 101);
        expect(watered).toMatchObject({ ok: true, reason: "watered" });
        if (!watered.ok) return;
        expect(watered.session.compost).toBe(planted.session.compost - WATER_COST);
        expect(watered.session.pots[0]?.watered).toBe(true);
        expect(planted.session.pots[0]?.watered).toBe(false);
        expect(WATER_GROWTH_BONUS).toBe(4);
        expect(getPotStatus(watered.session, 1, 110)).toMatchObject({ state: "growing", remainingSeconds: 1, watered: true });
        expect(getPotStatus(watered.session, 1, 111)).toMatchObject({ state: "ready", remainingSeconds: 0, watered: true });
        expect(waterPlant(watered.session, 1, 102)).toMatchObject({ ok: false, reason: "already-watered" });
        expect(waterPlant(watered.session, 1, 111)).toMatchObject({ ok: false, reason: "not-growing" });
    });

    test("keeps new player sessions isolated", () => {
        const first = createSession();
        const second = createSession();
        const planted = plantSeed(first, 1, "moss", 100);
        expect(planted.ok).toBe(true);
        if (!planted.ok) return;
        expect(createSessionView(second, 100).pots.every((pot) => pot.state === "empty")).toBe(true);
        expect(second.compost).toBe(3);
    });
});
