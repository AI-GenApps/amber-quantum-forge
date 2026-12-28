import { describe, expect, test } from "bun:test";

const records = new Map();
let failuresBeforeCommit = 0;
let failuresAfterCommit = 0;
let now = 100;

const dataStore = {
    UpdateAsync(key, transform) {
        const [next] = transform(records.get(key));
        if (next === undefined) return [undefined];
        if (failuresBeforeCommit > 0) {
            failuresBeforeCommit -= 1;
            throw new Error("temporary write failure");
        }
        records.set(key, next);
        if (failuresAfterCommit > 0) {
            failuresAfterCommit -= 1;
            throw new Error("committed response was lost");
        }
        return [next];
    },
};

globalThis.typeIs = (value, kind) => kind === "table" ? typeof value === "object" && value !== null : typeof value === kind;
globalThis.pairs = (value) => ({
    *[Symbol.iterator]() {
        if (Array.isArray(value)) {
            for (let index = 0; index < value.length; index += 1) yield [index + 1, value[index]];
            return;
        }
        for (const [key, entry] of Object.entries(value)) yield [key, entry];
    },
});
globalThis.math = { floor: Math.floor, max: Math.max, min: Math.min };
globalThis.os = { time: () => now };
globalThis.task = { wait: () => undefined };
globalThis.pcall = (callback) => {
    try {
        return [true, callback()];
    } catch (error) {
        return [false, error];
    }
};
globalThis.$tuple = (...values) => values;
Object.defineProperty(Array.prototype, "size", { value() { return this.length; }, configurable: true });
Object.defineProperty(Object.prototype, "size", { value() { return Array.isArray(this) ? this.length : Object.keys(this).length; }, configurable: true });
globalThis.game = {
    JobId: "job-a",
    GetService(name) {
        if (name === "RunService") return { IsStudio: () => false };
        if (name === "DataStoreService") return { GetDataStore: () => dataStore };
        throw new Error(`Unexpected service: ${name}`);
    },
};

const { createProgressionStore } = await import("../src/server/progression-store");
const catalog = [{ id: "starter", name: "Starter", category: "theme", description: "Free", price: 0, defaultOwned: true, sortOrder: 0 }];

describe("progression DataStore adapter", () => {
    test("fences lease contention, releases, and reacquires without replacing another lease", () => {
        const store = createProgressionStore();
        const first = store.load(41, "lease-a", catalog);
        expect(first.status).toBe("loaded");
        if (first.status !== "loaded") return;

        game.JobId = "job-b";
        expect(store.load(41, "lease-b", catalog).status).toBe("lease-lost");
        expect(records.get("player:41").lease.leaseId).toBe("lease-a");

        game.JobId = "job-a";
        expect(store.release(41, "lease-a", { ...first.profile, coins: 25 }, catalog)).toBe("released");
        expect(records.get("player:41").profile.coins).toBe(25);
        expect(records.get("player:41").lease).toBeUndefined();

        game.JobId = "job-b";
        const second = store.load(41, "lease-b", catalog);
        expect(second.status).toBe("loaded");
        expect(records.get("player:41").lease.leaseId).toBe("lease-b");
    });

    test("returns transient write failure and succeeds on a guarded retry", () => {
        const store = createProgressionStore();
        const loaded = store.load(52, "lease-save", catalog);
        expect(loaded.status).toBe("loaded");
        if (loaded.status !== "loaded") return;

        failuresBeforeCommit = 5;
        expect(store.save(52, "lease-save", { ...loaded.profile, coins: 100 }, catalog)).toBe("transient");
        expect(records.get("player:52").profile.coins).toBe(0);

        failuresBeforeCommit = 0;
        expect(store.save(52, "lease-save", { ...loaded.profile, coins: 100 }, catalog)).toBe("saved");
        expect(records.get("player:52").profile.coins).toBe(100);
    });

    test("reconciles a receipt after an ambiguous crash and makes release idempotent", () => {
        const store = createProgressionStore();
        const loaded = store.load(63, "lease-receipt", catalog);
        expect(loaded.status).toBe("loaded");
        if (loaded.status !== "loaded") return;
        const staleSnapshot = { ...loaded.profile, coins: 100 };

        failuresAfterCommit = 5;
        expect(store.applyReceipt(63, "lease-receipt", "purchase-1", 500, catalog)).toBe("uncertain");
        expect(records.get("player:63").profile.coins).toBe(500);
        expect(records.get("player:63").profile.processedReceipts["purchase-1"]).toBe(500);

        failuresAfterCommit = 0;
        expect(store.applyReceipt(63, "lease-receipt", "purchase-1", 500, catalog)).toBe("committed");
        expect(records.get("player:63").profile.coins).toBe(500);
        expect(store.save(63, "lease-receipt", staleSnapshot, catalog)).toBe("saved");
        expect(records.get("player:63").profile.coins).toBe(600);

        failuresAfterCommit = 5;
        expect(store.release(63, "lease-receipt", staleSnapshot, catalog)).toBe("released");
        expect(records.get("player:63").profile.coins).toBe(600);
        expect(records.get("player:63").profile.processedReceipts["purchase-1"]).toBe(500);
        expect(records.get("player:63").lease).toBeUndefined();
    });
});
