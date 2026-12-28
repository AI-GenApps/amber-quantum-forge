import { migrateProfile, type CatalogItem, type Profile } from "../shared/progression";
import type { ProgressionRemotes } from "./progression-remotes";
import type { ProgressionSession } from "./progression-session";
import type { ProgressionStore } from "./progression-store";
import { publishBest } from "./progression-leaderboard";

type LifecycleOptions = {
    catalog: readonly CatalogItem[];
    sessions: Map<number, ProgressionSession>;
    store: ProgressionStore;
    remotes: ProgressionRemotes;
    isClosing(): boolean;
};

export type ProgressionLifecycle = {
    loadPlayer(player: Player): void;
    releasePlayer(player: Player): boolean;
    activeLoads(): number;
    activeReleases(): number;
    pendingReleases(): number;
};

function highestScore(profile: Profile): number {
    let score = 0;
    for (const [, value] of pairs(profile.bestScores)) {
        if (value > score) score = value;
    }
    return score;
}

export function createProgressionLifecycle(options: LifecycleOptions): ProgressionLifecycle {
    const players = game.GetService("Players");
    const httpService = game.GetService("HttpService");
    const loadingUsers = new Map<number, Player>();
    const retryPlayers = new Map<number, Player>();
    const pendingReleaseRetries = new Map<number, ProgressionSession>();
    let loadCount = 0;
    let releaseCount = 0;
    let pendingReleaseCount = 0;

    function currentPlayer(player: Player): boolean {
        return !options.isClosing() && player.Parent === players && players.GetPlayerByUserId(player.UserId) === player;
    }

    function scheduleLoadRetry(player: Player): void {
        if (options.isClosing() || retryPlayers.get(player.UserId) === player) return;
        retryPlayers.set(player.UserId, player);
        task.delay(1, () => {
            if (retryPlayers.get(player.UserId) === player) retryPlayers.delete(player.UserId);
            if (currentPlayer(player)) loadPlayer(player);
        });
    }

    function scheduleReleaseRetry(session: ProgressionSession): void {
        const userId = session.player.UserId;
        if (pendingReleaseRetries.get(userId) === session) return;
        pendingReleaseRetries.set(userId, session);
        pendingReleaseCount += 1;
        task.delay(2, () => {
            if (pendingReleaseRetries.get(userId) !== session) return;
            pendingReleaseRetries.delete(userId);
            pendingReleaseCount -= 1;
            if (options.sessions.get(userId) === session) releasePlayer(session.player);
        });
    }

    function cancelReleaseRetry(session: ProgressionSession): void {
        const userId = session.player.UserId;
        if (pendingReleaseRetries.get(userId) !== session) return;
        pendingReleaseRetries.delete(userId);
        pendingReleaseCount -= 1;
    }

    function releaseOrphan(userId: number, leaseId: string, profile: Profile): void {
        releaseCount += 1;
        task.spawn(() => {
            let result = options.store.release(userId, leaseId, profile, options.catalog);
            while (result === "transient") {
                task.wait(2);
                result = options.store.release(userId, leaseId, profile, options.catalog);
            }
            releaseCount -= 1;
            if (result !== "released") warn("Orphaned progression lease was no longer owned for user " + userId);
        });
    }

    function abandonUncertainLoad(userId: number, leaseId: string): void {
        releaseCount += 1;
        task.spawn(() => {
            let result = options.store.abandon(userId, leaseId, options.catalog);
            while (result === "transient") {
                task.wait(2);
                result = options.store.abandon(userId, leaseId, options.catalog);
            }
            releaseCount -= 1;
        });
    }

    function releasePlayer(player: Player): boolean {
        const session = options.sessions.get(player.UserId);
        if (!session) return true;
        if (session.releasing) {
            while (session.releasing && options.sessions.get(player.UserId) === session) task.wait(0.05);
            return !session.fenced;
        }
        cancelReleaseRetry(session);
        if (session.fenced) {
            options.sessions.delete(player.UserId);
            return false;
        }
        session.releasing = true;
        session.ready = false;
        const snapshot = migrateProfile(session.profile, options.catalog);
        releaseCount += 1;
        try {
            let result = options.store.release(player.UserId, session.leaseId, snapshot, options.catalog);
            for (let attempt = 0; result === "transient" && attempt < 2; attempt += 1) {
                task.wait(0.3 * (attempt + 1));
                result = options.store.release(player.UserId, session.leaseId, snapshot, options.catalog);
            }
            if (result === "transient") {
                session.releasing = false;
                scheduleReleaseRetry(session);
                return false;
            }
            session.fenced = result === "lease-lost";
            if (result === "released") {
                const score = highestScore(snapshot);
                if (score > session.publishedBest && publishBest(player.UserId, score)) session.publishedBest = score;
            }
            options.sessions.delete(player.UserId);
            return result === "released";
        } finally {
            releaseCount -= 1;
        }
    }

    function loadPlayer(player: Player): void {
        const userId = player.UserId;
        if (!currentPlayer(player)) return;
        const existing = options.sessions.get(userId);
        if (existing) {
            if (existing.player === player && existing.ready) return;
            scheduleLoadRetry(player);
            if (!existing.releasing) task.spawn(() => releasePlayer(existing.player));
            return;
        }
        if (loadingUsers.has(userId)) {
            scheduleLoadRetry(player);
            return;
        }
        loadingUsers.set(userId, player);
        loadCount += 1;
        const leaseId = httpService.GenerateGUID(false);
        let result: ReturnType<ProgressionStore["load"]> = { status: "transient" };
        try {
            result = options.store.load(userId, leaseId, options.catalog);
        } finally {
            loadCount -= 1;
            if (loadingUsers.get(userId) === player) loadingUsers.delete(userId);
        }
        const current = players.GetPlayerByUserId(userId);
        if (result.status !== "loaded") {
            warn("Progression profile unavailable for user " + userId + " (" + result.status + ")");
            if (result.status === "transient") abandonUncertainLoad(userId, leaseId);
            if (current) scheduleLoadRetry(current);
            if (current === player) options.remotes.sendLoading(player);
            return;
        }
        if (options.isClosing() || current !== player || player.Parent !== players) {
            releaseOrphan(userId, leaseId, result.profile);
            if (!options.isClosing() && current) scheduleLoadRetry(current);
            return;
        }
        const session: ProgressionSession = {
            player,
            profile: result.profile,
            leaseId,
            ready: true,
            doubleEarn: false,
            dirtyVersion: 0,
            savedVersion: 0,
            saveFailures: 0,
            publishedBest: 0,
            saveScheduled: false,
            releasing: false,
            fenced: false,
        };
        options.sessions.set(userId, session);
        options.remotes.checkPass(session);
        options.remotes.sendUpdate(session, "Progression ready");
    }

    return {
        loadPlayer(player) {
            loadPlayer(player);
        },
        releasePlayer(player) {
            return releasePlayer(player);
        },
        activeLoads() {
            return loadCount;
        },
        activeReleases() {
            return releaseCount;
        },
        pendingReleases() {
            return pendingReleaseCount;
        },
    };
}
