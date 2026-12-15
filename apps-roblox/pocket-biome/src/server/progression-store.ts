import { applyReceipt, createProfile, isFutureProfileSchema, migrateProfile, reconcileReceipts, type CatalogItem, type Profile } from "../shared/progression";

type SessionLease = { ownerJobId: string; leaseId: string; expiresAt: number };
type StoredRecord = { schemaVersion: number; profile: Profile; lease?: SessionLease; lastReleasedLeaseId?: string };
type UpdateResult = { status: "updated"; record: StoredRecord } | { status: "cancelled" | "transient" };

export type LoadResult = { status: "loaded"; profile: Profile } | { status: "lease-lost" | "transient" };
export type SaveResult = "saved" | "lease-lost" | "transient";
export type ReceiptResult = "committed" | "lease-lost" | "uncertain";
export type ReleaseResult = "released" | "lease-lost" | "transient";

const PROFILE_STORE_NAME = "AQF_PlayerProgression_v1";
const LEASE_SECONDS = 180;
const RETRY_COUNT = 5;
const LOCK_WAIT_SECONDS = 0.05;
const runService = game.GetService("RunService");
const isStudio = runService.IsStudio();
const dataStore = isStudio ? undefined : game.GetService("DataStoreService").GetDataStore(PROFILE_STORE_NAME);
const dataLocks = new Map<number, boolean>();

function parseLease(value: unknown): SessionLease | undefined {
    if (!typeIs(value, "table")) return undefined;
    const record = value as Record<string, unknown>;
    if (!typeIs(record.ownerJobId, "string") || !typeIs(record.leaseId, "string") || !typeIs(record.expiresAt, "number")) return undefined;
    return { ownerJobId: record.ownerJobId, leaseId: record.leaseId, expiresAt: record.expiresAt };
}

function parseStored(value: unknown, catalog: readonly CatalogItem[]): StoredRecord | undefined {
    if (value === undefined) return { schemaVersion: 1, profile: createProfile(catalog) };
    if (!typeIs(value, "table") || isFutureProfileSchema(value)) return undefined;
    const raw = value as Record<string, unknown>;
    if (raw.schemaVersion === undefined) return { schemaVersion: 1, profile: migrateProfile(value, catalog) };
    if (!typeIs(raw.schemaVersion, "number") || !typeIs(raw.profile, "table")) return undefined;
    const lease = raw.lease === undefined ? undefined : parseLease(raw.lease);
    if (raw.lease !== undefined && lease === undefined) return undefined;
    if (raw.lastReleasedLeaseId !== undefined && !typeIs(raw.lastReleasedLeaseId, "string")) return undefined;
    return {
        schemaVersion: 1,
        profile: migrateProfile(raw.profile, catalog),
        lease,
        lastReleasedLeaseId: typeIs(raw.lastReleasedLeaseId, "string") ? raw.lastReleasedLeaseId : undefined,
    };
}

function acquireDataLock(userId: number): void {
    while (dataLocks.get(userId) === true) task.wait(LOCK_WAIT_SECONDS);
    dataLocks.set(userId, true);
}

function releaseDataLock(userId: number): void {
    dataLocks.delete(userId);
}

function updateRecord(userId: number, catalog: readonly CatalogItem[], transform: (record: StoredRecord) => StoredRecord | undefined): UpdateResult {
    if (!dataStore) return { status: "cancelled" };
    acquireDataLock(userId);
    let result: UpdateResult = { status: "transient" };
    try {
        for (let attempt = 0; attempt < RETRY_COUNT; attempt += 1) {
            const [success, value] = pcall(() => {
                const [updated] = dataStore.UpdateAsync<unknown, StoredRecord>("player:" + userId, (raw) => {
                    const current = parseStored(raw, catalog);
                    return $tuple(current ? transform(current) : undefined);
                });
                return updated;
            });
            if (!success) {
                task.wait(0.15 * (attempt + 1));
                continue;
            }
            if (value === undefined) {
                result = { status: "cancelled" };
                break;
            }
            const record = parseStored(value, catalog);
            result = record ? { status: "updated", record } : { status: "cancelled" };
            break;
        }
    } finally {
        releaseDataLock(userId);
    }
    return result;
}

export type ProgressionStore = {
    isStudio: boolean;
    load(userId: number, leaseId: string, catalog: readonly CatalogItem[]): LoadResult;
    save(userId: number, leaseId: string, profile: Profile, catalog: readonly CatalogItem[]): SaveResult;
    applyReceipt(userId: number, leaseId: string, receiptId: string, coins: number, catalog: readonly CatalogItem[]): ReceiptResult;
    release(userId: number, leaseId: string, profile: Profile, catalog: readonly CatalogItem[]): ReleaseResult;
    abandon(userId: number, leaseId: string, catalog: readonly CatalogItem[]): ReleaseResult;
};

export function createProgressionStore(): ProgressionStore {
    return {
        isStudio,
        load(userId, leaseId, catalog) {
            if (isStudio) return { status: "loaded", profile: createProfile(catalog) };
            const result = updateRecord(userId, catalog, (current) => {
                const lease = current.lease;
                if (lease && lease.ownerJobId !== game.JobId && lease.expiresAt > os.time()) return undefined;
                return {
                    schemaVersion: 1,
                    profile: current.profile,
                    lease: { ownerJobId: game.JobId, leaseId, expiresAt: os.time() + LEASE_SECONDS },
                };
            });
            if (result.status === "transient") return { status: "transient" };
            if (result.status !== "updated" || result.record.lease?.leaseId !== leaseId) return { status: "lease-lost" };
            return { status: "loaded", profile: result.record.profile };
        },
        save(userId, leaseId, profile, catalog) {
            if (isStudio) return "saved";
            const result = updateRecord(userId, catalog, (current) => {
                if (current.lease?.leaseId !== leaseId) return undefined;
                return {
                    schemaVersion: 1,
                    profile: reconcileReceipts(profile, current.profile),
                    lease: { ownerJobId: game.JobId, leaseId, expiresAt: os.time() + LEASE_SECONDS },
                };
            });
            if (result.status === "transient") return "transient";
            return result.status === "updated" && result.record.lease?.leaseId === leaseId ? "saved" : "lease-lost";
        },
        applyReceipt(userId, leaseId, receiptId, coins, catalog) {
            if (isStudio) return "uncertain";
            const result = updateRecord(userId, catalog, (current) => {
                if (current.lease?.leaseId !== leaseId) return undefined;
                const applied = applyReceipt(current.profile, receiptId, coins);
                return {
                    schemaVersion: 1,
                    profile: applied.profile,
                    lease: { ownerJobId: game.JobId, leaseId, expiresAt: os.time() + LEASE_SECONDS },
                };
            });
            if (result.status === "transient") return "uncertain";
            if (result.status !== "updated" || result.record.lease?.leaseId !== leaseId) return "lease-lost";
            return result.record.profile.processedReceipts[receiptId] !== undefined ? "committed" : "uncertain";
        },
        release(userId, leaseId, profile, catalog) {
            if (isStudio) return "released";
            for (let attempt = 0; attempt < 3; attempt += 1) {
                const result = updateRecord(userId, catalog, (current) => {
                    if (current.lease?.leaseId === leaseId) {
                        return {
                            schemaVersion: 1,
                            profile: reconcileReceipts(profile, current.profile),
                            lastReleasedLeaseId: leaseId,
                        };
                    }
                    if (current.lease === undefined && current.lastReleasedLeaseId === leaseId) return current;
                    return undefined;
                });
                if (result.status === "transient") {
                    task.wait(0.2 * (attempt + 1));
                    continue;
                }
                if (result.status === "updated" && result.record.lease === undefined && result.record.lastReleasedLeaseId === leaseId) return "released";
                return "lease-lost";
            }
            return "transient";
        },
        abandon(userId, leaseId, catalog) {
            if (isStudio) return "released";
            const result = updateRecord(userId, catalog, (current) => {
                if (current.lease?.leaseId === leaseId) {
                    return { schemaVersion: 1, profile: current.profile, lastReleasedLeaseId: leaseId };
                }
                if (current.lease === undefined && current.lastReleasedLeaseId === leaseId) return current;
                return undefined;
            });
            if (result.status === "transient") return "transient";
            return result.status === "updated" && result.record.lease === undefined && result.record.lastReleasedLeaseId === leaseId ? "released" : "lease-lost";
        },
    };
}
