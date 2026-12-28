import { applyBest, applyEarn, isJsonObject, migrateProfile, type JsonObject, type Profile } from "../shared/progression";
import { catalog } from "../shared/progression-catalog";
import { createProgressionLifecycle } from "./progression-lifecycle";
import { createProgressionRemotes, type ProgressionRemotes } from "./progression-remotes";
import type { ProgressionReducer, ProgressionSession } from "./progression-session";
import { publishBest } from "./progression-leaderboard";
import { createProgressionStore } from "./progression-store";

type ProgressionApi = {
    start(): void;
    isReady(player: Player): boolean;
    getProfile(player: Player): Profile | undefined;
    award(player: Player, baseCoins: number, eventId?: string): boolean;
    recordBest(player: Player, key: string, score: number): boolean;
    updateProgress(player: Player, reducer: ProgressionReducer): boolean;
    release(player: Player): boolean;
};

const AUTOSAVE_SECONDS = 60;
const SAVE_COALESCE_SECONDS = 4;
const store = createProgressionStore();
const sessions = new Map<number, ProgressionSession>();
const players = game.GetService("Players");
let remotes: ProgressionRemotes;
let lifecycle: ReturnType<typeof createProgressionLifecycle>;
let started = false;
let closing = false;
let autosaveRunning = false;

function highestScore(profile: Profile): number {
    let score = 0;
    for (const [, value] of pairs(profile.bestScores)) {
        if (value > score) score = value;
    }
    return score;
}

function sessionFor(player: Player): ProgressionSession | undefined {
    return sessions.get(player.UserId);
}

function disableSession(session: ProgressionSession, message: string): void {
    session.ready = false;
    session.fenced = true;
    remotes.sendUpdate(session, message);
}

function saveSession(session: ProgressionSession): "saved" | "lease-lost" | "transient" {
    if (!session.ready || session.fenced || session.releasing) return "lease-lost";
    if (store.isStudio) {
        session.savedVersion = session.dirtyVersion;
        return "saved";
    }
    const version = session.dirtyVersion;
    const snapshot = migrateProfile(session.profile, catalog);
    const result = store.save(session.player.UserId, session.leaseId, snapshot, catalog);
    if (result !== "saved") return result;
    session.savedVersion = version;
    session.saveFailures = 0;
    const score = highestScore(snapshot);
    if (score > session.publishedBest && publishBest(session.player.UserId, score)) session.publishedBest = score;
    if (session.dirtyVersion > version) scheduleSave(session, 0);
    return "saved";
}

function retryDelay(session: ProgressionSession): number {
    session.saveFailures += 1;
    if (session.saveFailures === 1) return 1;
    if (session.saveFailures === 2) return 2;
    return 5;
}

function scheduleSave(session: ProgressionSession, delaySeconds = SAVE_COALESCE_SECONDS): void {
    if (store.isStudio || !session.ready || session.saveScheduled || session.fenced || session.releasing) return;
    session.saveScheduled = true;
    task.delay(delaySeconds, () => {
        session.saveScheduled = false;
        if (!session.ready || session.fenced || session.releasing) return;
        const result = saveSession(session);
        if (result === "lease-lost") disableSession(session, "Save lease was lost. Progression is paused until reconnect.");
        else if (result === "transient") scheduleSave(session, retryDelay(session));
    });
}

function markDirty(session: ProgressionSession, notify = true): void {
    session.dirtyVersion += 1;
    if (notify) remotes.sendUpdate(session);
    scheduleSave(session);
}

function startAutosave(): void {
    task.spawn(() => {
        while (true) {
            task.wait(AUTOSAVE_SECONDS);
            if (store.isStudio || closing || autosaveRunning) continue;
            autosaveRunning = true;
            const queue: ProgressionSession[] = [];
            for (const player of players.GetPlayers()) {
                const session = sessionFor(player);
                if (session?.ready) queue.push(session);
            }
            let nextIndex = 0;
            let pendingWorkers = math.min(5, queue.size());
            const workerCount = pendingWorkers;
            for (let worker = 0; worker < workerCount; worker += 1) {
                task.spawn(() => {
                    while (true) {
                        const index = nextIndex;
                        nextIndex += 1;
                        if (index >= queue.size()) break;
                        const session = queue[index];
                        if (!session || !session.ready) continue;
                        const result = saveSession(session);
                        if (result === "lease-lost") disableSession(session, "Save lease was lost. Progression is paused until reconnect.");
                        else if (result === "transient") scheduleSave(session, retryDelay(session));
                    }
                    pendingWorkers -= 1;
                });
            }
            while (pendingWorkers > 0) task.wait(0.05);
            autosaveRunning = false;
        }
    });
}

function markRemoteUpdate(session: ProgressionSession): void {
    markDirty(session);
}

function disableRemoteSession(session: ProgressionSession, message: string): void {
    disableSession(session, message);
}

remotes = createProgressionRemotes({
    catalog,
    sessions,
    store,
    markDirty(session) {
        markRemoteUpdate(session);
    },
    disableSession(session, message) {
        disableRemoteSession(session, message);
    },
});

lifecycle = createProgressionLifecycle({
    catalog,
    sessions,
    store,
    remotes,
    isClosing() {
        return closing;
    },
});

export const progression: ProgressionApi = {
    start() {
        if (started) return;
        started = true;
        remotes.start();
        players.PlayerAdded.Connect((player) => lifecycle.loadPlayer(player));
        players.PlayerRemoving.Connect((player) => lifecycle.releasePlayer(player));
        for (const player of players.GetPlayers()) lifecycle.loadPlayer(player);
        startAutosave();
        game.BindToClose(() => {
            closing = true;
            let pending = 0;
            for (const player of players.GetPlayers()) {
                pending += 1;
                task.spawn(() => {
                    lifecycle.releasePlayer(player);
                    pending -= 1;
                });
            }
            const deadline = os.clock() + 25;
            while (
                pending > 0 ||
                lifecycle.activeReleases() > 0 ||
                lifecycle.activeLoads() > 0 ||
                lifecycle.pendingReleases() > 0
            ) {
                if (os.clock() >= deadline) break;
                task.wait(0.05);
            }
        });
    },
    isReady(player) {
        return sessionFor(player)?.ready === true;
    },
    getProfile(player) {
        const session = sessionFor(player);
        return session?.ready ? session.profile : undefined;
    },
    award(player, baseCoins, eventId) {
        const session = sessionFor(player);
        if (!session?.ready || session.fenced || session.releasing) return false;
        const profile = applyEarn(session.profile, baseCoins, session.doubleEarn, eventId);
        if (profile === session.profile) return false;
        session.profile = profile;
        markDirty(session);
        return true;
    },
    recordBest(player, key, score) {
        const session = sessionFor(player);
        if (!session?.ready || session.fenced || session.releasing) return false;
        const profile = applyBest(session.profile, key, score);
        if (profile === session.profile) return false;
        session.profile = profile;
        markDirty(session);
        return true;
    },
    updateProgress(player, reducer) {
        const session = sessionFor(player);
        if (!session?.ready || session.fenced || session.releasing) return false;
        const [success, nextProgress] = pcall(() => reducer({ ...session.profile.progress }));
        if (!success || !isJsonObject(nextProgress)) return false;
        session.profile = { ...session.profile, progress: nextProgress as JsonObject };
        markDirty(session, false);
        return true;
    },
    release(player) {
        return lifecycle.releasePlayer(player);
    },
};

progression.start();
