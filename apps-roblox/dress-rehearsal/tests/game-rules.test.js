import "./roblox-globals.js";
import { describe, expect, test } from "bun:test";

import { CHALLENGE, CHALLENGES, choosePiece, getPiecesForSlot, nextChallengeIndex, scoreOutfit, SLOT_ORDER } from "../src/shared/game-rules";

describe("Harbour Lunch rules", () => {
    test("keeps the six set-A slots and the content-plan challenge", () => {
        expect(SLOT_ORDER).toEqual(["top", "bottom", "shoes", "bag", "hat", "accessory"]);
        expect(CHALLENGE.id).toBe("riv-01");
        expect(CHALLENGE.title).toBe("Harbour Lunch");
        expect(getPiecesForSlot("top").map((piece) => piece.id)).toEqual([
            "item-riviera-1",
            "item-riviera-2",
            "item-rainy-city-3",
            "item-riviera-9",
            "item-riviera-10",
            "item-riviera-11",
        ]);
    });

    test("rotates through six data-driven briefs using the Riviera wardrobe", () => {
        expect(CHALLENGES.map((challenge) => challenge.id)).toEqual(["riv-01", "riv-02", "riv-03", "riv-04", "riv-05", "riv-06"]);
        expect(CHALLENGES.map((challenge) => challenge.rules.length)).toEqual([2, 2, 2, 2, 2, 2]);
        expect(CHALLENGE).toBe(CHALLENGES[0]);
        expect([nextChallengeIndex(0), nextChallengeIndex(1), nextChallengeIndex(5)]).toEqual([1, 2, 0]);
    });

    test("validates slot placement and gives an incomplete outfit zero stars", () => {
        const empty = {};
        expect(choosePiece(empty, "top", "item-riviera-4")).toBeUndefined();
        expect(scoreOutfit(empty)).toMatchObject({ complete: false, filled: 0, stars: 0 });
    });

    test("scores the committed three-star Harbour Lunch look at 83 harmony", () => {
        let outfit = {};
        const choices = [
            ["top", "item-riviera-1"],
            ["bottom", "item-riviera-4"],
            ["shoes", "item-riviera-5"],
            ["bag", "item-riviera-6"],
            ["hat", "item-riviera-7"],
            ["accessory", "item-riviera-8"],
        ];
        for (const [slot, pieceId] of choices) {
            const next = choosePiece(outfit, slot, pieceId);
            expect(next).toBeDefined();
            if (next) outfit = next;
        }

        expect(scoreOutfit(outfit)).toMatchObject({
            complete: true,
            warmth: 1,
            warmthOk: true,
            hasShade: true,
            rulesMet: 2,
            harmony: 83,
            stars: 3,
        });
    });

    test("preserves one-star and two-star outcomes for shade and warmth tradeoffs", () => {
        const noShade = [
            ["top", "item-riviera-2"],
            ["bottom", "item-riviera-4"],
            ["shoes", "item-riviera-5"],
            ["bag", "item-riviera-6"],
            ["hat", "roblox-no-hat"],
            ["accessory", "roblox-no-accessory"],
        ];
        let oneRule = {};
        for (const [slot, pieceId] of noShade) {
            const next = choosePiece(oneRule, slot, pieceId);
            if (next) oneRule = next;
        }
        expect(scoreOutfit(oneRule)).toMatchObject({ complete: true, rulesMet: 1, stars: 1 });

        const lowerHarmony = [
            ["top", "item-riviera-2"],
            ["bottom", "item-riviera-4"],
            ["shoes", "item-rainy-city-5"],
            ["bag", "item-rainy-city-6"],
            ["hat", "item-riviera-7"],
            ["accessory", "item-rainy-city-8"],
        ];
        let twoRules = {};
        for (const [slot, pieceId] of lowerHarmony) {
            const next = choosePiece(twoRules, slot, pieceId);
            if (next) twoRules = next;
        }
        expect(scoreOutfit(twoRules)).toMatchObject({ warmth: 2, harmony: 60, rulesMet: 2, stars: 2 });
    });

    test("scores the Provençal Market colour brief and checks its tangerine rule", () => {
        const look = {
            top: "item-riviera-1",
            bottom: "item-riviera-4",
            shoes: "item-riviera-5",
            bag: "item-riviera-6",
            hat: "item-riviera-7",
            accessory: "roblox-no-accessory",
        };
        expect(scoreOutfit(look, CHALLENGES[1])).toMatchObject({
            complete: true,
            warmth: 1,
            rulesMet: 2,
            ruleChecks: [true, true],
            stars: 3,
        });

        const noOrange = { ...look, bottom: "item-riviera-3" };
        expect(scoreOutfit(noOrange, CHALLENGES[1])).toMatchObject({
            warmthOk: true,
            ruleChecks: [true, false],
            rulesMet: 1,
            stars: 1,
        });
    });

    test("scores polished-piece counts for Blue-Hour Supper", () => {
        const polished = {
            top: "item-riviera-2",
            bottom: "item-rainy-city-4",
            shoes: "item-riviera-5",
            bag: "item-rainy-city-6",
            hat: "item-riviera-7",
            accessory: "item-riviera-8",
        };
        expect(scoreOutfit(polished, CHALLENGES[2])).toMatchObject({
            complete: true,
            warmth: 2,
            rulesMet: 2,
            ruleChecks: [true, true],
            stars: 3,
        });

        const casual = { ...polished, bag: "item-riviera-6", hat: "roblox-no-hat", accessory: "roblox-no-accessory" };
        expect(scoreOutfit(casual, CHALLENGES[2])).toMatchObject({
            warmthOk: true,
            ruleChecks: [true, false],
            rulesMet: 1,
            stars: 1,
        });
    });
});
