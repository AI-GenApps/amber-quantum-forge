import {
    createSession,
    createSessionView,
    decorateGarden,
    getPlantSpecies,
    harvestPlant,
    PLANT_CATALOG,
    plantSeed,
    type PlantId,
    type Session,
    type SessionView,
    waterPlant,
} from "../shared/game-rules";
import { allowGameRequest, createRateLimitState, forgetRateLimitPlayer } from "../shared/rate-limit";
import { findAvailablePlotSlot, getPlotCenter } from "../shared/plot-layout";
import { castGardenVote, removeGardenVotes } from "../shared/social";
import type { GardenListing } from "../shared/social";
import { restoreSession, serializeSession } from "../shared/session-persistence";
import { catalog } from "../shared/progression-catalog";
import { progression } from "./progression-service";
import { buildTerrarium } from "./world";
import { createGardenPlot, type GardenPlot, updateGardenDecorations, updateGardenVotes } from "./plot-world";

type ServerRequest = { action: string; potIndex?: unknown; speciesId?: unknown; decorationId?: unknown; ownerUserId?: unknown };
type ServerResponse = {
    ok: boolean;
    state: SessionView;
    error: string | undefined;
    ownedSpecies: Record<string, boolean>;
};
type WorldUpdate =
    | { action: "upsert"; plot: GardenListing }
    | { action: "remove"; ownerUserId: number }
    | { action: "snapshot"; plots: GardenListing[] }
    | { action: "votes"; counts: Array<{ ownerUserId: number; votes: number }> };

const players = game.GetService("Players");
const replicatedStorage = game.GetService("ReplicatedStorage");
const rateLimits = createRateLimitState();
const sessions = new Map<number, Session>();
const plotSlots = new Map<number, number>();
const plots = new Map<number, GardenPlot>();
const playerNames = new Map<number, string>();
const votesByOwner = new Map<number, Set<number>>();
const busyPlayers = new Set<number>();
const snapshotsSent = new Set<number>();
const world = buildTerrarium();
replicatedStorage.FindFirstChild("PocketBiomeRequest")?.Destroy();
replicatedStorage.FindFirstChild("PocketBiomeWorldUpdate")?.Destroy();
const remote = new Instance("RemoteFunction");
remote.Name = "PocketBiomeRequest";
remote.Parent = replicatedStorage;
const worldRemote = new Instance("RemoteEvent");
worldRemote.Name = "PocketBiomeWorldUpdate";
worldRemote.Parent = replicatedStorage;

function parseRequest(value: unknown): ServerRequest | undefined {
    if (!typeIs(value, "table")) return undefined;
    const request = value as { action?: unknown; potIndex?: unknown; speciesId?: unknown; decorationId?: unknown; ownerUserId?: unknown };
    if (!typeIs(request.action, "string")) return undefined;
    return { action: request.action, potIndex: request.potIndex, speciesId: request.speciesId, decorationId: request.decorationId, ownerUserId: request.ownerUserId };
}

function getOwnedSpecies(player: Player): Record<string, boolean> {
    const profile = progression.getProfile(player);
    const owned: Record<string, boolean> = {};
    for (const species of PLANT_CATALOG) {
        const item = catalog.find((entry) => entry.id === `seed-${species.id}`);
        owned[species.id] = item?.defaultOwned === true || profile?.owned[item?.id ?? ""] === true;
    }
    return owned;
}

function publicPlot(ownerUserId: number, now: number, viewerUserId?: number): GardenListing | undefined {
    const session = sessions.get(ownerUserId);
    const slot = plotSlots.get(ownerUserId);
    const ownerName = playerNames.get(ownerUserId);
    if (!session || slot === undefined || !ownerName) return undefined;
    const view = createSessionView(session, now);
    return {
        ownerUserId,
        ownerName,
        slot,
        pots: view.pots,
        decorations: view.decorations,
        votes: votesByOwner.get(ownerUserId)?.size() ?? 0,
        votedByViewer: viewerUserId !== undefined && votesByOwner.get(ownerUserId)?.has(viewerUserId) === true,
    };
}

function allPublicPlots(now: number, viewerUserId: number): GardenListing[] {
    const result: GardenListing[] = [];
    for (const [userId] of sessions) {
        const plot = publicPlot(userId, now, viewerUserId);
        if (plot) result.push(plot);
    }
    return result;
}

function response(player: Player, errorMessage: string | undefined): ServerResponse {
    const session = sessions.get(player.UserId) ?? createSession();
    const result: ServerResponse = {
        ok: errorMessage === undefined,
        state: createSessionView(session, os.time()),
        error: errorMessage,
        ownedSpecies: getOwnedSpecies(player),
    };
    return result;
}

function sendWorldSnapshot(player: Player): void {
    if (snapshotsSent.has(player.UserId)) return;
    worldRemote.FireClient(player, { action: "snapshot", plots: allPublicPlots(os.time(), player.UserId) } satisfies WorldUpdate);
    snapshotsSent.add(player.UserId);
}

function saveSession(player: Player, session: Session): void {
    progression.updateProgress(player, (current) => ({ ...current, pocketBiome: serializeSession(session) }));
}

function uniqueFlowers(album: Record<string, number>): number {
    let count = 0;
    for (const species of PLANT_CATALOG) {
        if ((album[species.id] ?? 0) > 0) count += 1;
    }
    return count;
}

function sendPlotUpdate(ownerUserId: number): void {
    const plot = publicPlot(ownerUserId, os.time());
    if (plot) worldRemote.FireAllClients({ action: "upsert", plot } satisfies WorldUpdate);
}

function awardHarvest(player: Player, session: Session, speciesId: PlantId): void {
    progression.award(player, 4, `pocket-harvest-${session.harvestCount}`);
    progression.recordBest(player, "flowers-discovered", uniqueFlowers(session.album));
    const species = getPlantSpecies(speciesId);
    if (species?.rarity === "rare") progression.recordBest(player, "rare-flowers-harvested", session.album[species.id] ?? 0);
}

function moveCharacterToPlot(player: Player): void {
    const slot = plotSlots.get(player.UserId);
    const center = slot === undefined ? undefined : getPlotCenter(slot);
    const character = player.Character;
    if (!center || !character) return;
    const root = character.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
    if (root) character.PivotTo(new CFrame(new Vector3(center.x + 8, 4, center.z + 7)));
}

function loadPlayer(player: Player): void {
    while (player.Parent === players && !progression.isReady(player)) task.wait(0.5);
    if (player.Parent === undefined || !progression.isReady(player)) return;
    const profile = progression.getProfile(player);
    if (!profile || sessions.has(player.UserId)) return;
    const occupied = new Set<number>();
    for (const [, slot] of plotSlots) occupied.add(slot);
    const slot = findAvailablePlotSlot(occupied);
    if (slot === undefined) return;
    const session = restoreSession(profile.progress.pocketBiome);
    sessions.set(player.UserId, session);
    plotSlots.set(player.UserId, slot);
    playerNames.set(player.UserId, player.DisplayName);
    const plot = createGardenPlot(world.plots, player.UserId, player.DisplayName, slot);
    if (!plot) {
        sessions.delete(player.UserId);
        plotSlots.delete(player.UserId);
        playerNames.delete(player.UserId);
        return;
    }
    plots.set(player.UserId, plot);
    updateGardenDecorations(plot, session.decorations);
    player.CharacterAdded.Connect(() => task.delay(0.2, () => moveCharacterToPlot(player)));
    moveCharacterToPlot(player);
    sendPlotUpdate(player.UserId);
}

function applyRequest(player: Player, request: ServerRequest): ServerResponse {
    const session = sessions.get(player.UserId);
    if (!session || !progression.isReady(player)) return response(player, "profile-loading");
    if (request.action === "get") {
        sendWorldSnapshot(player);
        return response(player, undefined);
    }
    if (busyPlayers.has(player.UserId)) return response(player, "garden-busy");
    busyPlayers.add(player.UserId);
    let result = response(player, "unknown-action");
    try {
        const now = os.time();
        if (request.action === "plant") {
            if (!typeIs(request.potIndex, "number") || !typeIs(request.speciesId, "string")) result = response(player, "invalid-plant-request");
            else if (getPlantSpecies(request.speciesId) && !getOwnedSpecies(player)[request.speciesId]) result = response(player, "seed-not-owned");
            else {
                const action = plantSeed(session, request.potIndex, request.speciesId, now);
                if (action.ok) {
                    sessions.set(player.UserId, action.session);
                    saveSession(player, action.session);
                    sendPlotUpdate(player.UserId);
                    result = response(player, undefined);
                } else result = response(player, action.reason);
            }
        } else if (request.action === "water") {
            if (!typeIs(request.potIndex, "number")) result = response(player, "invalid-water-request");
            else {
                const action = waterPlant(session, request.potIndex, now);
                if (action.ok) {
                    sessions.set(player.UserId, action.session);
                    saveSession(player, action.session);
                    sendPlotUpdate(player.UserId);
                    result = response(player, undefined);
                } else result = response(player, action.reason);
            }
        } else if (request.action === "harvest") {
            if (!typeIs(request.potIndex, "number")) result = response(player, "invalid-harvest-request");
            else {
                const speciesId = session.pots[request.potIndex - 1]?.speciesId;
                const action = harvestPlant(session, request.potIndex, now);
                if (action.ok) {
                    sessions.set(player.UserId, action.session);
                    saveSession(player, action.session);
                    if (speciesId) awardHarvest(player, action.session, speciesId);
                    sendPlotUpdate(player.UserId);
                    result = response(player, undefined);
                } else result = response(player, action.reason);
            }
        } else if (request.action === "decorate") {
            if (!typeIs(request.decorationId, "string")) result = response(player, "invalid-decoration-request");
            else {
                const action = decorateGarden(session, request.decorationId);
                if (action.ok) {
                    sessions.set(player.UserId, action.session);
                    saveSession(player, action.session);
                    const plot = plots.get(player.UserId);
                    if (plot) updateGardenDecorations(plot, action.session.decorations);
                    sendPlotUpdate(player.UserId);
                    result = response(player, undefined);
                } else result = response(player, action.reason);
            }
        } else if (request.action === "vote") {
            if (!typeIs(request.ownerUserId, "number") || request.ownerUserId % 1 !== 0) result = response(player, "invalid-vote-request");
            else if (request.ownerUserId === player.UserId) result = response(player, "self-vote");
            else if (!sessions.has(request.ownerUserId)) result = response(player, "garden-not-found");
            else {
                const vote = castGardenVote(votesByOwner, player.UserId, request.ownerUserId);
                if (vote.ok) {
                    const plot = plots.get(request.ownerUserId);
                    if (plot) updateGardenVotes(plot, vote.votes);
                    worldRemote.FireAllClients({ action: "votes", counts: [{ ownerUserId: request.ownerUserId, votes: vote.votes }] } satisfies WorldUpdate);
                    result = response(player, undefined);
                } else result = response(player, vote.reason);
            }
        }
    } finally {
        busyPlayers.delete(player.UserId);
    }
    return result;
}

remote.OnServerInvoke = (player, payload: unknown) => {
    if (!allowGameRequest(rateLimits, player.UserId, os.clock())) return response(player, "rate-limited");
    const request = parseRequest(payload);
    if (!request) return response(player, "invalid-request");
    return applyRequest(player, request);
};

players.PlayerAdded.Connect((player) => task.spawn(() => loadPlayer(player)));
players.GetPlayers().forEach((player) => task.spawn(() => loadPlayer(player)));
players.PlayerRemoving.Connect((player) => {
    sessions.delete(player.UserId);
    const plot = plots.get(player.UserId);
    plot?.model.Destroy();
    plots.delete(player.UserId);
    plotSlots.delete(player.UserId);
    playerNames.delete(player.UserId);
    snapshotsSent.delete(player.UserId);
    const changedVotes = removeGardenVotes(votesByOwner, player.UserId);
    forgetRateLimitPlayer(rateLimits, player.UserId);
    busyPlayers.delete(player.UserId);
    worldRemote.FireAllClients({ action: "remove", ownerUserId: player.UserId } satisfies WorldUpdate);
    for (const item of changedVotes) {
        const ownerPlot = plots.get(item.ownerUserId);
        if (ownerPlot) updateGardenVotes(ownerPlot, item.votes);
    }
    if (changedVotes.size() > 0) worldRemote.FireAllClients({ action: "votes", counts: changedVotes } satisfies WorldUpdate);
    progression.release(player);
});
