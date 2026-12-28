import { describe, expect, test } from "bun:test";

globalThis.typeIs = (value, kind) => {
    if (kind === "table") return typeof value === "object" && value !== null;
    return typeof value === kind;
};
globalThis.pairs = (value) => ({
    *[Symbol.iterator]() {
        if (Array.isArray(value)) {
            for (let index = 0; index < value.length; index += 1) yield [index + 1, value[index]];
            return;
        }
        for (const key of Object.keys(value)) yield [key, value[key]];
    },
});
globalThis.math = { floor: Math.floor, max: Math.max, min: Math.min };
Object.defineProperty(Array.prototype, "size", { value() { return this.length; }, configurable: true });
Object.defineProperty(Object.prototype, "size", { value() { return Array.isArray(this) ? this.length : Object.keys(this).length; }, configurable: true });

const {
    applyBest,
    applyDailyClaim,
    applyEarn,
    applyEquip,
    applyPurchase,
    applyReceipt,
    createProfile,
    dailyRewardForClaim,
    dailyRewardForStreak,
    isFutureProfileSchema,
    isJsonValue,
    migrateProfile,
    reconcileReceipts,
    toPublicProfile,
} = await import("../src/shared/progression");
const { COIN_BUNDLE_GRANT, COIN_BUNDLE_PRODUCT_ID, DOUBLE_EARN_PASS_ID, getCoinBundleGrant } = await import("../src/shared/monetization-config");

const catalog = [
    { id: "starter-skin", name: "Starter", category: "skin", description: "Free", price: 0, defaultOwned: true, sortOrder: 0 },
    { id: "sunset-skin", name: "Sunset", category: "skin", description: "Warm colors", price: 120, defaultOwned: false, sortOrder: 1 },
    { id: "coastal-car", name: "Coastal", category: "vehicle", description: "Compact", price: 300, defaultOwned: true, sortOrder: 0 },
];

describe("shared Roblox progression rules", () => {
    test("gates placeholder monetization IDs and defines the 500 coin grant", () => {
        expect(COIN_BUNDLE_PRODUCT_ID).toBe(0);
        expect(DOUBLE_EARN_PASS_ID).toBe(0);
        expect(COIN_BUNDLE_GRANT).toBe(500);
        expect(getCoinBundleGrant(0)).toBeUndefined();
        expect(getCoinBundleGrant(123)).toBeUndefined();
    });

    test("creates catalog defaults and migrates bounded profile fields", () => {
        const profile = createProfile(catalog);
        expect(profile.owned).toEqual({ "starter-skin": true, "coastal-car": true });
        expect(profile.equipped).toEqual({ skin: "starter-skin", vehicle: "coastal-car" });

        const migrated = migrateProfile(
            {
                schemaVersion: 0,
                coins: 45.9,
                owned: { "sunset-skin": true, invalid: 1 },
                equipped: { skin: "sunset-skin", vehicle: "missing" },
                bestScores: { route: 12, invalid: "high" },
                daily: { lastClaimDay: 21, streak: 4, totalClaims: 9 },
                progress: { garden: { compost: 3, pots: [{ species: "moss" }] } },
                processedReceipts: { "old-receipt": 500 },
                recentAwardEvents: Array.from({ length: 150 }, (_, index) => `run-${index}`),
            },
            catalog,
        );

        expect(migrated).toMatchObject({
            schemaVersion: 1,
            coins: 45,
            owned: { "starter-skin": true, "coastal-car": true, "sunset-skin": true },
            equipped: { skin: "sunset-skin", vehicle: "coastal-car" },
            bestScores: { route: 12 },
            daily: { lastClaimDay: 21, streak: 4, totalClaims: 9 },
            processedReceipts: { "old-receipt": 500 },
        });
        expect(migrated.recentAwardEvents).toHaveLength(128);
        expect(migrated.progress).toEqual({ garden: { compost: 3, pots: [{ species: "moss" }] } });
        expect(isFutureProfileSchema({ schemaVersion: 2, profile: {} })).toBe(true);
    });

    test("doubles earned coins, deduplicates run events and bounds event history", () => {
        let profile = createProfile(catalog);
        profile = applyEarn(profile, 35, true, "player:run:1");
        expect(profile.coins).toBe(70);
        expect(applyEarn(profile, 35, true, "player:run:1")).toBe(profile);
        for (let index = 0; index < 160; index += 1) profile = applyEarn(profile, 1, false, `run-${index}`);
        expect(profile.recentAwardEvents).toHaveLength(128);
        expect(profile.coins).toBe(230);
    });

    test("purchases and equips only catalog-owned items using server balance", () => {
        const initial = { ...createProfile(catalog), coins: 100 };
        expect(applyPurchase(initial, catalog, "sunset-skin").result).toBe("insufficient-funds");
        const funded = { ...initial, coins: 150 };
        const purchase = applyPurchase(funded, catalog, "sunset-skin");
        expect(purchase.result).toBe("purchased");
        expect(purchase.profile).toMatchObject({ coins: 30, owned: { "sunset-skin": true } });
        expect(applyPurchase(purchase.profile, catalog, "sunset-skin").result).toBe("already-owned");
        expect(applyPurchase(purchase.profile, catalog, "unknown").result).toBe("unknown-item");
        expect(applyEquip(purchase.profile, catalog, "sunset-skin")).toMatchObject({ result: "equipped", profile: { equipped: { skin: "sunset-skin" } } });
        expect(applyEquip(initial, catalog, "sunset-skin").result).toBe("not-owned");
        expect(applyEquip(initial, catalog, "unknown").result).toBe("unknown-item");
        expect(applyEquip(initial, catalog, "starter-skin").profile).toBe(initial);
    });

    test("tracks best scores and once-per-day streak claims", () => {
        const initial = createProfile(catalog);
        const firstBest = applyBest(initial, "route-a", 12);
        expect(applyBest(firstBest, "route-a", 9)).toBe(firstBest);
        expect(applyBest(firstBest, "route-a", 15).bestScores["route-a"]).toBe(15);
        expect(dailyRewardForStreak(1)).toBe(50);
        expect(dailyRewardForStreak(7)).toBe(110);

        const dayOne = applyDailyClaim(initial, 200, dailyRewardForStreak(1));
        expect(dayOne).toMatchObject({ result: "claimed", profile: { coins: 50, daily: { lastClaimDay: 200, streak: 1, totalClaims: 1 } } });
        expect(applyDailyClaim(dayOne.profile, 200, 50)).toMatchObject({ result: "already-claimed" });
        expect(applyDailyClaim(dayOne.profile, 201, dailyRewardForStreak(2))).toMatchObject({
            result: "claimed",
            profile: { coins: 110, daily: { lastClaimDay: 201, streak: 2, totalClaims: 2 } },
        });
        expect(applyDailyClaim(dayOne.profile, 203, dailyRewardForStreak(1)).profile.daily.streak).toBe(1);
        expect(dailyRewardForClaim(201, 2, 202)).toBe(70);
        expect(dailyRewardForClaim(201, 2, 204)).toBe(50);
    });

    test("atomically records durable receipt IDs and repairs stale queued saves", () => {
        const stored = applyReceipt(createProfile(catalog), "purchase-1", 500);
        expect(stored).toMatchObject({ applied: true, profile: { coins: 500, processedReceipts: { "purchase-1": 500 } } });
        expect(applyReceipt(stored.profile, "purchase-1", 500)).toMatchObject({ applied: false, profile: stored.profile });

        const staleSnapshot = { ...createProfile(catalog), coins: 80 };
        const reconciled = reconcileReceipts(staleSnapshot, stored.profile);
        expect(reconciled).toMatchObject({ coins: 580, processedReceipts: { "purchase-1": 500 } });
        expect(reconcileReceipts(reconciled, stored.profile)).toMatchObject({ coins: 580, processedReceipts: { "purchase-1": 500 } });
    });

    test("accepts JSON-safe progress and never exposes receipt or game progress data", () => {
        const nested = { pots: [{ species: "moss", watered: true }], compost: 12 };
        expect(isJsonValue(nested)).toBe(true);
        expect(isJsonValue(Number.NaN)).toBe(false);
        expect(isJsonValue(Number.POSITIVE_INFINITY)).toBe(false);
        expect(isJsonValue(undefined)).toBe(false);
        expect(isJsonValue(() => 1)).toBe(false);
        const cycle = {};
        cycle.self = cycle;
        expect(isJsonValue(cycle)).toBe(false);

        const profile = { ...createProfile(catalog), progress: { garden: nested }, processedReceipts: { receipt: 500 }, recentAwardEvents: ["run"] };
        expect(toPublicProfile(profile)).not.toHaveProperty("progress");
        expect(toPublicProfile(profile)).not.toHaveProperty("processedReceipts");
        expect(toPublicProfile(profile)).not.toHaveProperty("recentAwardEvents");
    });
});
