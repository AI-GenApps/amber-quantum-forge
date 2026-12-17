import { describe, expect, test } from "bun:test";

const values = new Map();
let sortedCalls = 0;
let clock = 0;
let duringSort;
const orderedStore = {
    UpdateAsync(key, transform) {
        const next = transform(values.get(key));
        values.set(key, next);
        return next;
    },
    GetSortedAsync(_ascending, pageSize) {
        sortedCalls += 1;
        const rows = [...values.entries()]
            .map(([key, value]) => ({ key, value }))
            .sort((left, right) => right.value - left.value)
            .slice(0, pageSize);
        if (duringSort) {
            const callback = duringSort;
            duringSort = undefined;
            callback();
        }
        return { GetCurrentPage: () => rows };
    },
};

globalThis.typeIs = (value, kind) => typeof value === kind;
globalThis.tonumber = (value) => Number(value);
globalThis.tostring = (value) => String(value);
globalThis.math = { floor: Math.floor, max: Math.max };
globalThis.os = { clock: () => clock };
globalThis.task = { wait: () => undefined };
globalThis.pcall = (callback) => {
    try {
        return [true, callback()];
    } catch (error) {
        return [false, error];
    }
};
globalThis.game = {
    GetService(name) {
        if (name === "RunService") return { IsStudio: () => false };
        if (name === "DataStoreService") return { GetOrderedDataStore: () => orderedStore };
        if (name === "Players") return { GetNameFromUserIdAsync: (userId) => `User${userId}` };
        throw new Error(`Unexpected service: ${name}`);
    },
};

const { publishBest, readLeaderboard } = await import("../src/server/progression-leaderboard");

describe("progression leaderboard", () => {
    test("uses numeric user keys, integral scores, and one refresh at a time", () => {
        expect(publishBest(42, 19.75)).toBe(true);
        expect(publishBest(42, 18.25)).toBe(true);
        expect(publishBest(43, 6.9)).toBe(true);
        expect([...values.keys()]).toEqual(["42", "43"]);
        expect(values.get("42")).toBe(19);
        expect(values.get("43")).toBe(6);

        const initial = readLeaderboard();
        expect(initial.entries).toEqual([
            { rank: 1, userId: 42, username: "User42", score: 19 },
            { rank: 2, userId: 43, username: "User43", score: 6 },
        ]);
        expect(sortedCalls).toBe(1);

        clock = 61;
        let concurrent;
        duringSort = () => {
            concurrent = readLeaderboard();
        };
        const refreshed = readLeaderboard();
        expect(sortedCalls).toBe(2);
        expect(concurrent).toEqual(initial);
        expect(refreshed).toEqual(initial);
    });
});
