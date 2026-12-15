import { describe, expect, test } from "bun:test";

import { CHALLENGE, choosePiece, getPiecesForSlot, scoreOutfit, SLOT_ORDER } from "../src/shared/game-rules";

describe("Harbour Lunch rules", () => {
    test("keeps the six set-A slots and the content-plan challenge", () => {
        expect(SLOT_ORDER).toEqual(["top", "bottom", "shoes", "bag", "hat", "accessory"]);
        expect(CHALLENGE.id).toBe("riv-01");
        expect(CHALLENGE.title).toBe("Harbour Lunch");
        expect(getPiecesForSlot("top").map((piece) => piece.id)).toEqual([
            "item-riviera-1",
            "item-riviera-2",
            "item-rainy-city-3",
        ]);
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
});
