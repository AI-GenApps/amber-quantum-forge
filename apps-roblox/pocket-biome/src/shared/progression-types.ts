export const PROGRESSION_SCHEMA_VERSION = 1;
export const MAX_RECENT_AWARD_EVENTS = 128;
export const MAX_COIN_BALANCE = 1_000_000_000;

export type JsonValue = string | number | boolean | JsonValue[] | { [key: string]: JsonValue };
export type JsonObject = { [key: string]: JsonValue };

export type CatalogItem = {
    id: string;
    name: string;
    category: string;
    description: string;
    price: number;
    defaultOwned: boolean;
    sortOrder: number;
};

export type DailyProgress = {
    lastClaimDay: number;
    streak: number;
    totalClaims: number;
};

export type Profile = {
    schemaVersion: 1;
    coins: number;
    owned: Record<string, true>;
    equipped: Record<string, string>;
    bestScores: Record<string, number>;
    daily: DailyProgress;
    progress: JsonObject;
    processedReceipts: Record<string, number>;
    recentAwardEvents: string[];
};

export type PublicProfile = {
    schemaVersion: 1;
    coins: number;
    owned: Record<string, true>;
    equipped: Record<string, string>;
    bestScores: Record<string, number>;
    daily: DailyProgress;
};

function isArrayValue(value: unknown): value is unknown[] {
    if (!typeIs(value, "table")) return false;
    const length = (value as unknown[]).size();
    if (length === 0) return false;
    let count = 0;
    for (const [key] of pairs(value as Record<number, unknown>)) {
        if (!typeIs(key, "number") || key < 1 || key > length || key % 1 !== 0) return false;
        count += 1;
    }
    return count === length;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeIs(value, "table") && !isArrayValue(value);
}

function finiteNumber(value: unknown): value is number {
    return typeIs(value, "number") && value - value === 0;
}

function safeInteger(value: unknown, fallback: number, minimum: number, maximum: number): number {
    if (!finiteNumber(value)) return fallback;
    return math.max(minimum, math.min(maximum, math.floor(value)));
}

function catalogItem(catalog: readonly CatalogItem[], itemId: string): CatalogItem | undefined {
    for (const item of catalog) {
        if (item.id === itemId) return item;
    }
    return undefined;
}

function copyTrueRecord(value: unknown): Record<string, true> {
    const result: Record<string, true> = {};
    if (!isRecord(value)) return result;
    for (const [key, entry] of pairs(value)) {
        if (typeIs(key, "string") && entry === true) result[key] = true;
    }
    return result;
}

function copyStringRecord(value: unknown): Record<string, string> {
    const result: Record<string, string> = {};
    if (!isRecord(value)) return result;
    for (const [key, entry] of pairs(value)) {
        if (typeIs(key, "string") && typeIs(entry, "string")) result[key] = entry;
    }
    return result;
}

function copyNumberRecord(value: unknown): Record<string, number> {
    const result: Record<string, number> = {};
    if (!isRecord(value)) return result;
    for (const [key, entry] of pairs(value)) {
        if (typeIs(key, "string") && finiteNumber(entry) && entry >= 0) result[key] = entry;
    }
    return result;
}

function copyReceiptRecord(value: unknown): Record<string, number> {
    const result: Record<string, number> = {};
    if (!isRecord(value)) return result;
    for (const [key, entry] of pairs(value)) {
        if (!typeIs(key, "string")) continue;
        if (finiteNumber(entry) && entry >= 0) result[key] = entry;
        else if (entry === true) result[key] = 0;
    }
    return result;
}

function copyJsonValue(value: JsonValue): JsonValue {
    if (!typeIs(value, "table")) return value;
    if (isArrayValue(value)) {
        const result: JsonValue[] = [];
        for (const entry of value) result.push(copyJsonValue(entry as JsonValue));
        return result;
    }
    const result: JsonObject = {};
    for (const [key, entry] of pairs(value as Record<string, JsonValue>)) {
        if (typeIs(key, "string")) result[key] = copyJsonValue(entry);
    }
    return result;
}

function copyJsonObject(value: unknown): JsonObject {
    if (!isRecord(value)) return {};
    const result: JsonObject = {};
    for (const [key, entry] of pairs(value)) {
        if (typeIs(key, "string") && isJsonValue(entry)) result[key] = copyJsonValue(entry);
    }
    return result;
}

function copyDaily(value: unknown): DailyProgress {
    if (!isRecord(value)) return { lastClaimDay: -1, streak: 0, totalClaims: 0 };
    return {
        lastClaimDay: safeInteger(value.lastClaimDay, -1, -1, 100_000_000),
        streak: safeInteger(value.streak, 0, 0, 100_000_000),
        totalClaims: safeInteger(value.totalClaims, 0, 0, 2_000_000_000),
    };
}

function copyRecentEvents(value: unknown): string[] {
    if (!isArrayValue(value)) return [];
    const events: string[] = [];
    for (const eventId of value) {
        if (!typeIs(eventId, "string") || eventId === "" || events.includes(eventId)) continue;
        events.push(eventId);
        if (events.size() > MAX_RECENT_AWARD_EVENTS) events.shift();
    }
    return events;
}

export function isJsonValue(value: unknown, ancestors: object[] = []): value is JsonValue {
    if (typeIs(value, "string") || typeIs(value, "boolean")) return true;
    if (typeIs(value, "number")) return finiteNumber(value);
    if (!typeIs(value, "table") || ancestors.includes(value)) return false;
    ancestors.push(value);
    let valid = true;
    if (isArrayValue(value)) {
        for (const entry of value) {
            if (!isJsonValue(entry, ancestors)) {
                valid = false;
                break;
            }
        }
    } else {
        for (const [key, entry] of pairs(value)) {
            if (!typeIs(key, "string") || !isJsonValue(entry, ancestors)) {
                valid = false;
                break;
            }
        }
    }
    ancestors.pop();
    return valid;
}

export function isJsonObject(value: unknown): value is JsonObject {
    return isRecord(value) && isJsonValue(value);
}

export function isFutureProfileSchema(value: unknown): boolean {
    if (!isRecord(value)) return false;
    if (finiteNumber(value.schemaVersion) && value.schemaVersion > PROGRESSION_SCHEMA_VERSION) return true;
    return isRecord(value.profile) && finiteNumber(value.profile.schemaVersion) && value.profile.schemaVersion > PROGRESSION_SCHEMA_VERSION;
}

export function createProfile(catalog: readonly CatalogItem[] = []): Profile {
    const owned: Record<string, true> = {};
    const equipped: Record<string, string> = {};
    for (const item of catalog) {
        if (!item.defaultOwned) continue;
        owned[item.id] = true;
        if (equipped[item.category] === undefined) equipped[item.category] = item.id;
    }
    return {
        schemaVersion: PROGRESSION_SCHEMA_VERSION,
        coins: 0,
        owned,
        equipped,
        bestScores: {},
        daily: { lastClaimDay: -1, streak: 0, totalClaims: 0 },
        progress: {},
        processedReceipts: {},
        recentAwardEvents: [],
    };
}

export function migrateProfile(value: unknown, catalog: readonly CatalogItem[] = []): Profile {
    const defaults = createProfile(catalog);
    if (!isRecord(value)) return defaults;
    const raw = isRecord(value.profile) ? value.profile : value;
    const owned = copyTrueRecord(raw.owned);
    for (const item of catalog) {
        if (item.defaultOwned) owned[item.id] = true;
    }
    const equipped = copyStringRecord(raw.equipped);
    for (const [category, itemId] of pairs(equipped)) {
        const item = catalogItem(catalog, itemId);
        if (!item || item.category !== category || owned[item.id] !== true) delete equipped[category];
    }
    for (const item of catalog) {
        if (owned[item.id] === true && equipped[item.category] === undefined) equipped[item.category] = item.id;
    }
    return {
        schemaVersion: PROGRESSION_SCHEMA_VERSION,
        coins: safeInteger(raw.coins, 0, 0, MAX_COIN_BALANCE),
        owned,
        equipped,
        bestScores: copyNumberRecord(raw.bestScores),
        daily: copyDaily(raw.daily),
        progress: copyJsonObject(raw.progress),
        processedReceipts: copyReceiptRecord(raw.processedReceipts),
        recentAwardEvents: copyRecentEvents(raw.recentAwardEvents),
    };
}

export function toPublicProfile(profile: Profile): PublicProfile {
    return {
        schemaVersion: profile.schemaVersion,
        coins: profile.coins,
        owned: { ...profile.owned },
        equipped: { ...profile.equipped },
        bestScores: { ...profile.bestScores },
        daily: { ...profile.daily },
    };
}
