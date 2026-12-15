import { MAX_COIN_BALANCE, MAX_RECENT_AWARD_EVENTS, type CatalogItem, type DailyProgress, type Profile } from "./progression-types";

export type PurchaseResult = "purchased" | "already-owned" | "unknown-item" | "insufficient-funds";
export type EquipResult = "equipped" | "not-owned" | "unknown-item";
export type DailyClaimResult = "claimed" | "already-claimed";

function finiteNumber(value: unknown): value is number {
    return typeIs(value, "number") && value - value === 0;
}

function catalogItem(catalog: readonly CatalogItem[], itemId: string): CatalogItem | undefined {
    for (const item of catalog) {
        if (item.id === itemId) return item;
    }
    return undefined;
}

export function applyEarn(profile: Profile, baseAmount: number, doubleEarn: boolean, eventId?: string): Profile {
    if (!finiteNumber(baseAmount) || baseAmount <= 0) return profile;
    if (eventId !== undefined && profile.recentAwardEvents.includes(eventId)) return profile;
    const amount = math.floor(baseAmount) * (doubleEarn ? 2 : 1);
    if (amount <= 0) return profile;
    const recentAwardEvents = [...profile.recentAwardEvents];
    if (eventId !== undefined && eventId !== "") {
        recentAwardEvents.push(eventId);
        while (recentAwardEvents.size() > MAX_RECENT_AWARD_EVENTS) recentAwardEvents.shift();
    }
    return { ...profile, coins: math.min(MAX_COIN_BALANCE, profile.coins + amount), recentAwardEvents };
}

export function applyBest(profile: Profile, key: string, score: number): Profile {
    if (key === "" || !finiteNumber(score) || score < 0 || score <= (profile.bestScores[key] ?? -1)) return profile;
    return { ...profile, bestScores: { ...profile.bestScores, [key]: score } };
}

export function applyPurchase(profile: Profile, catalog: readonly CatalogItem[], itemId: string): { profile: Profile; result: PurchaseResult } {
    const item = catalogItem(catalog, itemId);
    if (!item) return { profile, result: "unknown-item" };
    if (profile.owned[item.id] === true) return { profile, result: "already-owned" };
    if (!finiteNumber(item.price) || item.price < 0 || profile.coins < item.price) return { profile, result: "insufficient-funds" };
    const equipped = profile.equipped[item.category] === undefined ? { ...profile.equipped, [item.category]: item.id } : profile.equipped;
    return { profile: { ...profile, coins: profile.coins - item.price, owned: { ...profile.owned, [item.id]: true }, equipped }, result: "purchased" };
}

export function applyEquip(profile: Profile, catalog: readonly CatalogItem[], itemId: string): { profile: Profile; result: EquipResult } {
    const item = catalogItem(catalog, itemId);
    if (!item) return { profile, result: "unknown-item" };
    if (profile.owned[item.id] !== true) return { profile, result: "not-owned" };
    if (profile.equipped[item.category] === item.id) return { profile, result: "equipped" };
    return { profile: { ...profile, equipped: { ...profile.equipped, [item.category]: item.id } }, result: "equipped" };
}

export function dailyRewardForStreak(streak: number): number {
    return math.min(200, 50 + math.max(0, math.floor(streak) - 1) * 10);
}

export function dailyRewardForClaim(lastClaimDay: number, currentStreak: number, utcDay: number): number {
    const nextStreak = lastClaimDay === utcDay - 1 ? currentStreak + 1 : 1;
    return dailyRewardForStreak(nextStreak);
}

export function applyDailyClaim(profile: Profile, utcDay: number, reward: number): { profile: Profile; result: DailyClaimResult } {
    if (!finiteNumber(utcDay) || utcDay < 0 || !finiteNumber(reward) || reward < 0) return { profile, result: "already-claimed" };
    const day = math.floor(utcDay);
    if (profile.daily.lastClaimDay === day) return { profile, result: "already-claimed" };
    const streak = profile.daily.lastClaimDay === day - 1 ? profile.daily.streak + 1 : 1;
    const daily: DailyProgress = { lastClaimDay: day, streak, totalClaims: profile.daily.totalClaims + 1 };
    return { profile: { ...profile, coins: math.min(MAX_COIN_BALANCE, profile.coins + math.floor(reward)), daily }, result: "claimed" };
}

export function applyReceipt(profile: Profile, receiptId: string, currencyGrant: number): { profile: Profile; applied: boolean } {
    if (receiptId === "" || profile.processedReceipts[receiptId] !== undefined) return { profile, applied: false };
    if (!finiteNumber(currencyGrant) || currencyGrant <= 0) return { profile, applied: false };
    const grantedCoins = math.floor(currencyGrant);
    return {
        profile: {
            ...profile,
            coins: math.min(MAX_COIN_BALANCE, profile.coins + grantedCoins),
            processedReceipts: { ...profile.processedReceipts, [receiptId]: grantedCoins },
        },
        applied: true,
    };
}

export function reconcileReceipts(snapshot: Profile, persisted: Profile): Profile {
    let coins = snapshot.coins;
    const processedReceipts = { ...snapshot.processedReceipts };
    for (const [receiptId, grantedCoins] of pairs(persisted.processedReceipts)) {
        if (processedReceipts[receiptId] !== undefined) continue;
        processedReceipts[receiptId] = grantedCoins;
        coins = math.min(MAX_COIN_BALANCE, coins + grantedCoins);
    }
    return { ...snapshot, coins, processedReceipts };
}
