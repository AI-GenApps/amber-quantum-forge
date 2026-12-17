import {
    getPlantSpecies,
    type PlantId,
    type SessionView,
} from "../shared/game-rules";
import { getPlotCenter, type PlotCenter } from "../shared/plot-layout";
import { nextCompletionRetryDelay } from "../shared/retry-policy";
import { createGardenHud, type GardenHud } from "./hud";
import { renderGardenHud } from "./hud-render";
import { aimCameraAtGarden } from "./garden-camera";
import { createGardenSocialUI, type GardenSocialUI } from "./garden-social";
import { updatePlantVisuals } from "./plant-visuals";
import { startGardenHeartbeat } from "./garden-heartbeat";
import { createGardenWorldClient, type GardenWorldClient } from "./garden-world-client";
import { playGardenMoment } from "./pot-feedback";
import { cue } from "./Music";

type ClientRequest =
    | { action: "get" }
    | { action: "plant"; potIndex: number; speciesId: PlantId }
    | { action: "water" | "harvest"; potIndex: number }
    | { action: "decorate"; decorationId: string }
    | { action: "vote"; ownerUserId: number };
type ServerResponse = {
    ok: boolean;
    state: SessionView;
    error: string | undefined;
    ownedSpecies: Record<string, boolean>;
};
const players = game.GetService("Players");
const replicatedStorage = game.GetService("ReplicatedStorage");
const workspace = game.GetService("Workspace");
const player = players.LocalPlayer;
const playerGui = player.WaitForChild("PlayerGui") as PlayerGui;
const remote = replicatedStorage.WaitForChild("PocketBiomeRequest") as RemoteFunction;
const worldRemote = replicatedStorage.WaitForChild("PocketBiomeWorldUpdate") as RemoteEvent;
const progressionUpdated = replicatedStorage.WaitForChild("ProgressionUpdated") as RemoteEvent;
const viewsRoot = new Instance("Folder");
viewsRoot.Name = `GardenPlantViews_${player.UserId}`;
viewsRoot.Parent = workspace;
const completionRequested = new Set<number>();
const completionRetryAt = new Map<number, number>();
const completionRetryDelay = new Map<number, number>();
const plotVisualRadius = 72;
let hud: GardenHud | undefined;
let social: GardenSocialUI | undefined;
let worldClient: GardenWorldClient | undefined;
let currentState: SessionView | undefined;
let ownedSpecies: Record<string, boolean> = {};
let selectedPot = 1;
let selectedSpecies: PlantId = "moss";
let noticeText = "Choose a seed, then tap a pot button";
let lastProfileRefresh = 0;
let profileRefreshScheduled = false;

function parseResponse(value: unknown): ServerResponse | undefined {
    if (!typeIs(value, "table")) return undefined;
    const candidate = value as { ok?: unknown; state?: unknown; error?: unknown; ownedSpecies?: unknown };
    if (!typeIs(candidate.ok, "boolean") || !typeIs(candidate.state, "table") || !typeIs(candidate.ownedSpecies, "table")) return undefined;
    return candidate as ServerResponse;
}

function currentGardenCenter(): PlotCenter | undefined {
    return worldClient?.currentGardenCenter();
}

function render(): void {
    if (!currentState || !hud) return;
    renderGardenHud(hud, {
        potChoices: hud.potChoices,
        speciesChoices: hud.speciesChoices,
        decorationChoices: hud.decorationChoices,
    }, currentState, selectedPot, selectedSpecies, ownedSpecies, noticeText, social?.isVisiting() ?? false);
}

function isNearViewer(center: PlotCenter): boolean {
    return worldClient?.isNearViewer(center) ?? false;
}

function actionError(reason: string | undefined): string {
    if (reason === "insufficient-compost") return "Gather a little more compost first.";
    if (reason === "already-watered") return "This flower already had a fresh sip.";
    if (reason === "growing") return "This little flower needs more time.";
    if (reason === "seed-not-owned") return "Unlock this fixed seed in the shop first.";
    if (reason === "already-owned") return "That garden decoration is already here.";
    if (reason === "self-vote") return "Leave a bloom for another garden.";
    if (reason === "already-voted") return "You already left a bloom here.";
    if (reason === "garden-not-found") return "That garden has left this server.";
    if (reason === "rate-limited") return "Take a breath, then try again.";
    return "That garden action needs a moment.";
}

function deferCompletionRefresh(): void {
    const now = os.clock();
    currentState?.pots.forEach((pot) => {
        if (pot.state !== "growing" || pot.remainingSeconds > 0) return;
        const delay = nextCompletionRetryDelay(completionRetryDelay.get(pot.index));
        completionRetryDelay.set(pot.index, delay);
        completionRetryAt.set(pot.index, now + delay);
        completionRequested.delete(pot.index);
    });
}

function request(action: ClientRequest): void {
    if (action.action !== "get") cue("action");
    const previousPot = action.action === "harvest" ? currentState?.pots[action.potIndex - 1] : undefined;
    const [ok, value] = pcall(() => remote.InvokeServer(action));
    if (!ok) {
        if (action.action === "get") task.delay(1, () => request({ action: "get" }));
        noticeText = "The garden is waking up. Tap again in a moment.";
        render();
        return;
    }
    const response = parseResponse(value);
    if (!response) {
        noticeText = "The garden lost its place. Please try again.";
        render();
        return;
    }
    if (!response.ok && action.action === "get") {
        if (response.error === "profile-loading") task.delay(1, () => request({ action: "get" }));
        noticeText = "Your greenhouse is getting ready.";
        render();
        return;
    }
    currentState = response.state;
    ownedSpecies = response.ownedSpecies;
    const now = os.clock();
    currentState.pots.forEach((pot) => {
        completionRequested.delete(pot.index);
        if (pot.state !== "growing") {
            completionRetryAt.delete(pot.index);
            completionRetryDelay.delete(pot.index);
        }
    });
    if (!response.ok) {
        cue("miss");
        noticeText = actionError(response.error);
    } else if (action.action === "get") {
        if (noticeText === "Your greenhouse is getting ready." || noticeText === "Choose a seed, then tap a pot button") {
            noticeText = "Choose a pot and seed to begin.";
        }
        const center = worldClient?.gardens.get(social?.viewedOwner() ?? player.UserId)?.center;
        if (center) aimCameraAtGarden(center);
    } else if (action.action === "plant") {
        cue("success");
        const species = getPlantSpecies(action.speciesId);
        noticeText = `${species?.name ?? "A flower"} is taking root!`;
        const center = currentGardenCenter();
        if (center) playGardenMoment(worldClient?.gardens.get(player.UserId)?.folder ?? viewsRoot, center, action.potIndex, "seed");
    } else if (action.action === "water") {
        cue("success");
        noticeText = "A fresh sip! Growing a little faster.";
        const center = currentGardenCenter();
        if (center) playGardenMoment(worldClient?.gardens.get(player.UserId)?.folder ?? viewsRoot, center, action.potIndex, "water");
    } else if (action.action === "harvest") {
        cue("success");
        const species = getPlantSpecies(previousPot?.speciesId);
        noticeText = `Collected ${species?.name ?? "a flower"}! Compost added.`;
        const center = currentGardenCenter();
        if (center) playGardenMoment(worldClient?.gardens.get(player.UserId)?.folder ?? viewsRoot, center, action.potIndex, "harvest");
    } else if (action.action === "decorate") {
        cue("success");
        noticeText = "Your garden has a new little detail.";
        const center = currentGardenCenter();
        if (center) playGardenMoment(worldClient?.gardens.get(player.UserId)?.folder ?? viewsRoot, center, selectedPot, "decorate");
    } else if (action.action === "vote") {
        const garden = worldClient?.gardens.get(action.ownerUserId);
        if (garden) garden.plot = { ...garden.plot, votedByViewer: true };
        cue("success");
        noticeText = "A little bloom left for your neighbor.";
        social?.refresh();
    }
    render();
}

worldClient = createGardenWorldClient({
    userId: player.UserId,
    workspace,
    viewsRoot,
    viewedOwner: () => social?.viewedOwner(),
    isVisiting: () => social?.isVisiting() ?? false,
    hasState: () => currentState !== undefined,
    requestState: () => request({ action: "get" }),
    refreshVisits: () => social?.refresh(),
    returnHome: () => social?.home(),
});

function selectPot(index: number): void {
    if (social?.isVisiting()) return;
    selectedPot = index;
    noticeText = `Pot ${index} selected.`;
    cue("action");
    render();
}

function selectSpecies(id: PlantId): void {
    if (social?.isVisiting() || ownedSpecies[id] !== true) return;
    selectedSpecies = id;
    const species = getPlantSpecies(id);
    noticeText = `${species?.name ?? "Flower"} · ${species?.rarity ?? "common"} seed selected.`;
    cue("action");
    render();
}

function selectedStatus(): SessionView["pots"][number] | undefined {
    return currentState?.pots[selectedPot - 1];
}

function createUi(): void {
    social = createGardenSocialUI(playerGui, player.UserId, {
        getGardens: () => worldClient?.listings() ?? [],
        getCenter: (ownerUserId) => worldClient?.gardens.get(ownerUserId)?.center,
        onVote: (ownerUserId) => request({ action: "vote", ownerUserId }),
        onNotice: (message) => {
            noticeText = message;
            render();
        },
    });
    hud = createGardenHud(playerGui, {
        onSelectPot: (index) => selectPot(index),
        onSelectSpecies: (id) => selectSpecies(id),
        onDecorate: (decorationId) => request({ action: "decorate", decorationId }),
        onHome: () => social?.home(),
        onVisit: () => social?.open(),
    });
    hud.actionButton.Activated.Connect(() => {
        if (social?.isVisiting()) return;
        const status = selectedStatus();
        if (!status) return;
        if (status.state === "empty") request({ action: "plant", potIndex: selectedPot, speciesId: selectedSpecies });
        else if (status.state === "ready") request({ action: "harvest", potIndex: selectedPot });
    });
    hud.waterButton.Activated.Connect(() => {
        if (social?.isVisiting()) return;
        const status = selectedStatus();
        if (status?.state === "growing" && !status.watered) request({ action: "water", potIndex: selectedPot });
    });
    workspace.GetPropertyChangedSignal("CurrentCamera").Connect(() => {
        const ownerUserId = social?.viewedOwner() ?? player.UserId;
        const center = worldClient?.gardens.get(ownerUserId)?.center ?? getPlotCenter(0);
        if (center) task.defer(() => aimCameraAtGarden(center));
    });
    player.CharacterAdded.Connect(() => task.delay(0.5, () => {
        const ownerUserId = social?.viewedOwner() ?? player.UserId;
        const center = worldClient?.gardens.get(ownerUserId)?.center ?? getPlotCenter(0);
        if (center) aimCameraAtGarden(center);
    }));
    const center = currentGardenCenter() ?? getPlotCenter(0);
    if (center) aimCameraAtGarden(center);
    render();
}

createUi();

worldRemote.OnClientEvent.Connect((value) => worldClient?.update(value));
progressionUpdated.OnClientEvent.Connect(() => {
    if (profileRefreshScheduled) return;
    profileRefreshScheduled = true;
    task.delay(0.2, () => {
        profileRefreshScheduled = false;
        request({ action: "get" });
    });
});
request({ action: "get" });

startGardenHeartbeat({
    userId: player.UserId,
    gardens: worldClient.gardens,
    isNearViewer,
    currentGardenCenter,
    getState: () => currentState,
    completionRequested,
    completionRetryAt,
    render,
    requestRefresh: () => request({ action: "get" }),
});
