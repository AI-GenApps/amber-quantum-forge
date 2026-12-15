import { describe, expect, test } from "bun:test";

import {
    createSession,
    createSessionView,
    getPotStatus,
    harvestPlant,
    MOSSLING,
    plantSeed,
    restartSession,
} from "../src/shared/game-rules";
import { nextCompletionRetryDelay } from "../src/shared/retry-policy";

describe("Pocket Biome Mossling loop", () => {
    test("retries a failed completion check with bounded backoff", () => {
        expect(nextCompletionRetryDelay(undefined)).toBe(1);
        expect(nextCompletionRetryDelay(1)).toBe(2);
        expect(nextCompletionRetryDelay(2)).toBe(4);
        expect(nextCompletionRetryDelay(4)).toBe(8);
        expect(nextCompletionRetryDelay(8)).toBe(8);
        expect(nextCompletionRetryDelay(16)).toBe(8);
    });

    test("starts with six empty pots and the authored Mossling traits", () => {
        const session = createSession();
        const view = createSessionView(session, 100);
        expect(view.potCount).toBe(6);
        expect(view.pots).toHaveLength(6);
        expect(view.pots.every((pot) => pot.state === "empty")).toBe(true);
        expect(MOSSLING).toMatchObject({
            id: "moss",
            name: "Mossling",
            palette: "fern",
            pattern: "soft",
            affinity: "shade",
            growthSeconds: 10,
            behavior: "spreads",
        });
    });

    test("grows for ten elapsed seconds and awards two compost on harvest", () => {
        const session = createSession();
        const planted = plantSeed(session, 1, "moss", 100);
        expect(planted.ok).toBe(true);
        if (!planted.ok) return;
        expect(planted.session.pots[0]?.plantedAt).toBe(100);
        expect(session.pots[0]?.speciesId).toBeUndefined();
        expect(getPotStatus(planted.session, 1, 109)).toEqual({ state: "growing", remainingSeconds: 1 });
        expect(getPotStatus(planted.session, 1, 110)).toEqual({ state: "ready", remainingSeconds: 0 });

        const early = harvestPlant(planted.session, 1, 109);
        expect(early).toMatchObject({ ok: false, reason: "growing" });
        const harvested = harvestPlant(planted.session, 1, 110);
        expect(harvested).toMatchObject({ ok: true, reason: "harvested" });
        if (!harvested.ok) return;
        expect(harvested.session.compost).toBe(2);
        expect(harvested.session.album.moss).toBe(1);
        expect(getPotStatus(harvested.session, 1, 110)).toEqual({ state: "empty", remainingSeconds: 0 });
    });

    test("validates pot, time, species, and occupancy before planting", () => {
        const session = createSession();
        expect(plantSeed(session, 7, "moss", 100)).toMatchObject({ ok: false, reason: "invalid-pot" });
        expect(plantSeed(session, 1, "moss", Number.NaN)).toMatchObject({ ok: false, reason: "invalid-time" });
        expect(plantSeed(session, 1, "sunbud", 100)).toMatchObject({ ok: false, reason: "unknown-species" });
        const planted = plantSeed(session, 1, "moss", 100);
        expect(planted.ok).toBe(true);
        if (!planted.ok) return;
        expect(plantSeed(planted.session, 1, "moss", 101)).toMatchObject({ ok: false, reason: "pot-occupied" });
        expect(getPotStatus(planted.session, 2, 101)?.state).toBe("empty");
    });

    test("restart clears habitat, compost, and album for the active session", () => {
        const planted = plantSeed(createSession(), 1, "moss", 100);
        expect(planted.ok).toBe(true);
        if (!planted.ok) return;
        const harvested = harvestPlant(planted.session, 1, 110);
        expect(harvested.ok).toBe(true);
        if (!harvested.ok) return;
        const restarted = restartSession();
        const view = createSessionView(restarted, 500);
        expect(view.compost).toBe(0);
        expect(view.album).toEqual({});
        expect(view.pots.every((pot) => pot.state === "empty")).toBe(true);
    });
});
