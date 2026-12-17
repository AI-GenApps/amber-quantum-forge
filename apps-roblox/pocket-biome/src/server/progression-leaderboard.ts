export type LeaderboardEntry = { rank: number; userId: number; username: string; score: number };
export type LeaderboardSnapshot = { available: boolean; studio: boolean; entries: LeaderboardEntry[] };

const STORE_NAME = "AQF_Progression_Global_Best_v1";
const PAGE_SIZE = 10;
const CACHE_SECONDS = 60;
const FAILURE_CACHE_SECONDS = 8;
const isStudio = game.GetService("RunService").IsStudio();
const orderedStore = isStudio ? undefined : game.GetService("DataStoreService").GetOrderedDataStore(STORE_NAME);
let cachedSnapshot: { snapshot: LeaderboardSnapshot; expiresAt: number } | undefined;
let loadingSnapshot = false;
let cacheGeneration = 0;

function copySnapshot(snapshot: LeaderboardSnapshot): LeaderboardSnapshot {
    const entries: LeaderboardEntry[] = [];
    for (const entry of snapshot.entries) entries.push({ ...entry });
    return { available: snapshot.available, studio: snapshot.studio, entries };
}

function loadSnapshot(): LeaderboardSnapshot {
    if (!orderedStore) return { available: false, studio: true, entries: [] };
    const page = orderedStore.GetSortedAsync(false, PAGE_SIZE);
    const entries: LeaderboardEntry[] = [];
    let rank = 0;
    for (const row of page.GetCurrentPage()) {
        const userId = tonumber(row.key) ?? 0;
        if (userId <= 0 || !typeIs(row.value, "number") || row.value - row.value !== 0) continue;
        rank += 1;
        const [nameSuccess, username] = pcall(() => game.GetService("Players").GetNameFromUserIdAsync(userId as unknown as User));
        entries.push({ rank, userId, username: nameSuccess ? username : "Player " + userId, score: math.floor(row.value) });
    }
    return { available: true, studio: false, entries };
}

export function readLeaderboard(): LeaderboardSnapshot {
    const now = os.clock();
    if (cachedSnapshot && cachedSnapshot.expiresAt > now) return copySnapshot(cachedSnapshot.snapshot);
    if (isStudio) {
        const snapshot = { available: false, studio: true, entries: [] };
        cachedSnapshot = { snapshot, expiresAt: now + CACHE_SECONDS };
        return copySnapshot(snapshot);
    }
    if (loadingSnapshot) {
        return cachedSnapshot ? copySnapshot(cachedSnapshot.snapshot) : { available: false, studio: false, entries: [] };
    }
    loadingSnapshot = true;
    const generation = cacheGeneration;
    const [success, result] = pcall(loadSnapshot);
    loadingSnapshot = false;
    if (success) {
        if (generation === cacheGeneration) cachedSnapshot = { snapshot: result, expiresAt: now + CACHE_SECONDS };
        return copySnapshot(result);
    }
    const snapshot = { available: false, studio: false, entries: [] };
    if (generation === cacheGeneration) cachedSnapshot = { snapshot, expiresAt: now + FAILURE_CACHE_SECONDS };
    return copySnapshot(snapshot);
}

export function peekLeaderboard(): LeaderboardSnapshot {
    if (!cachedSnapshot || cachedSnapshot.expiresAt <= os.clock()) {
        return { available: false, studio: isStudio, entries: [] };
    }
    return copySnapshot(cachedSnapshot.snapshot);
}

export function publishBest(userId: number, score: number): boolean {
    if (!orderedStore || !typeIs(score, "number") || score - score !== 0 || score <= 0) return false;
    const orderedScore = math.floor(score);
    if (orderedScore <= 0) return false;
    for (let attempt = 0; attempt < 3; attempt += 1) {
        const [success] = pcall(() =>
            orderedStore.UpdateAsync(tostring(userId), (current) => {
                const currentScore = typeIs(current, "number") && current - current === 0 ? math.floor(current) : 0;
                return math.max(orderedScore, currentScore);
            }),
        );
        if (success) {
            cacheGeneration += 1;
            cachedSnapshot = undefined;
            return true;
        }
        task.wait(0.2 * (attempt + 1));
    }
    return false;
}
