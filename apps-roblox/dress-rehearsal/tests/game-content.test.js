import "./roblox-globals.js";
import { describe, expect, test } from "bun:test";

const { CHALLENGES, PIECES, SLOT_ORDER, getPiecesForSlot, validateGameContent } = await import("../src/shared/game-rules");
const { catalog } = await import("../src/shared/progression-catalog");
const { restoreDressSession, serializeDressSession, createDressSession, sumChallengeStars } = await import("../src/shared/session-persistence");
const { allowGameRequest, createRateLimitState } = await import("../src/shared/rate-limit");
const { castRunwayVote, removeRunwayVotesByPlayer } = await import("../src/shared/runway");

describe("Dress Rehearsal content and session progression", () => {
    test("keeps all authored briefs and wardrobe pieces valid and shop mapped", () => {
        expect(CHALLENGES).toHaveLength(6);
        expect(PIECES).toHaveLength(33);
        expect(validateGameContent()).toEqual([]);
        expect(new Set(PIECES.map((piece) => piece.id)).size).toBe(PIECES.length);
        expect(catalog.map((item) => item.id).sort()).toEqual(PIECES.map((piece) => piece.id).sort());
        for (const slot of SLOT_ORDER) expect(getPiecesForSlot(slot).length).toBeGreaterThanOrEqual(5);
        expect(catalog.filter((item) => !item.defaultOwned).every((item) => item.price > 0)).toBe(true);
    });

    test("restores only valid saved outfit and bounded star data", () => {
        const saved = {
            challengeIndex: 5,
            outfit: { top: "item-riviera-9", shoes: "item-riviera-5", invalid: "item-riviera-1" },
            challengeStars: { "riv-01": 3, "riv-02": 9, unknown: 2 },
        };
        const restored = restoreDressSession(saved);
        expect(restored).toMatchObject({ challengeIndex: 5, outfit: { top: "item-riviera-9", shoes: "item-riviera-5" }, challengeStars: { "riv-01": 3 } });
        expect(restoreDressSession({ challengeIndex: 999, outfit: { top: "missing" } })).toMatchObject({ challengeIndex: 0, outfit: {} });
        expect(serializeDressSession(restored)).toEqual({ challengeIndex: 5, outfit: { top: "item-riviera-9", shoes: "item-riviera-5" }, submitted: false, challengeStars: { "riv-01": 3 } });
        expect(sumChallengeStars(restored.challengeStars)).toBe(3);
    });

    test("limits fitting requests for each player and the whole server", () => {
        const limits = createRateLimitState();
        for (let index = 0; index < 16; index += 1) expect(allowGameRequest(limits, 10, index / 10)).toBe(true);
        expect(allowGameRequest(limits, 10, 1.5)).toBe(false);
        expect(allowGameRequest(limits, 10, 10)).toBe(true);
        const crowded = createRateLimitState();
        for (let index = 0; index < 240; index += 1) expect(allowGameRequest(crowded, index + 1, 1)).toBe(true);
        expect(allowGameRequest(crowded, 1000, 1)).toBe(false);
    });

    test("accepts one vote per look, blocks self voting, and removes leaving voters", () => {
        const votes = new Map([[20, { lookId: 3, voters: new Set() }]]);
        expect(castRunwayVote(votes, 20, 20, 3)).toEqual({ ok: false, reason: "self-vote" });
        expect(castRunwayVote(votes, 10, 20, 2)).toEqual({ ok: false, reason: "stale-look" });
        expect(castRunwayVote(votes, 10, 20, 3)).toEqual({ ok: true, votes: 1 });
        expect(castRunwayVote(votes, 10, 20, 3)).toEqual({ ok: false, reason: "already-voted" });
        expect(removeRunwayVotesByPlayer(votes, 10)).toEqual([{ ownerUserId: 20, votes: 0 }]);
    });
});
