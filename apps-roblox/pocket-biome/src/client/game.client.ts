import { getPlantSpecies, PLANT_CATALOG, type PlantId, type SessionView } from "../shared/game-rules";
import { nextCompletionRetryDelay } from "../shared/retry-policy";
import { createGardenHud, renderGardenHud } from "./hud";
import { updatePlantVisuals } from "./plant-visuals";
import { bindPotSelection, playGardenMoment, updatePotFeedback } from "./pot-feedback";

type ClientRequest =
    | { action: "get" }
    | { action: "plant"; potIndex: number; speciesId: PlantId }
    | { action: "water" | "harvest"; potIndex: number };
type ServerResponse = { ok: boolean; state: SessionView; error: string | undefined };

const players = game.GetService("Players");
const replicatedStorage = game.GetService("ReplicatedStorage");
const workspace = game.GetService("Workspace");
const runService = game.GetService("RunService");
const starterGui = game.GetService("StarterGui");
const player = players.LocalPlayer;
const playerGui = player.WaitForChild("PlayerGui") as PlayerGui;
const remote = replicatedStorage.WaitForChild("PocketBiomeRequest") as RemoteFunction;
const hud = createGardenHud(playerGui);
const plantFolder = new Instance("Folder");
plantFolder.Name = `MosslingVisuals${player.UserId}`;
plantFolder.Parent = workspace;
const growthEndsAt = new Map<number, number>();
const completionRequested = new Set<number>();
const completionRetryAt = new Map<number, number>();
const completionRetryDelay = new Map<number, number>();
let currentState: SessionView | undefined;
let selectedPot = 1;
let selectedSpecies: PlantId = "moss";
let noticeText = "Pick a seed, then tap a little pot";
let lastVisualRefresh = 0;
let lastAvatarRefresh = 0;

function parseResponse(value: unknown): ServerResponse | undefined {
    if (!typeIs(value, "table")) return undefined;
    const candidate = value as { ok?: unknown; state?: unknown; error?: unknown };
    if (!typeIs(candidate.ok, "boolean") || !typeIs(candidate.state, "table")) return undefined;
    return candidate as ServerResponse;
}

function setQuietChrome(): void {
    task.spawn(() => {
        for (let attempt = 0; attempt < 8; attempt += 1) {
            const [ok] = pcall(() => {
                starterGui.SetCoreGuiEnabled(Enum.CoreGuiType.Chat, false);
                starterGui.SetCoreGuiEnabled(Enum.CoreGuiType.PlayerList, false);
                starterGui.SetCoreGuiEnabled(Enum.CoreGuiType.Backpack, false);
            });
            if (ok) return;
            task.wait(0.5);
        }
    });
}

function configureCamera(): void {
    const camera = workspace.CurrentCamera;
    if (!camera) return;
    const viewport = camera.ViewportSize;
    const portrait = viewport.X < viewport.Y;
    camera.CameraType = Enum.CameraType.Scriptable;
    camera.FieldOfViewMode = Enum.FieldOfViewMode.Vertical;
    camera.FieldOfView = portrait ? 56 : 44;
    const target = new Vector3(0, 3.6, -0.4);
    const eye = portrait ? new Vector3(0, 21, 32) : new Vector3(0, 17, 21);
    camera.CFrame = CFrame.lookAt(eye, target);
    camera.Focus = new CFrame(target);
}

function hideCharacterDescendant(descendant: Instance): void {
    if (descendant.IsA("ForceField")) {
        descendant.Destroy();
        return;
    }
    if (descendant.IsA("BasePart")) descendant.LocalTransparencyModifier = 1;
    else if (descendant.IsA("Decal") || descendant.IsA("Texture")) descendant.Transparency = 1;
    else if (descendant.IsA("BillboardGui")) descendant.Enabled = false;
    else if (descendant.IsA("ParticleEmitter") || descendant.IsA("Trail") || descendant.IsA("Beam")) descendant.Enabled = false;
}

function hideAvatar(character: Model): void {
    character.GetDescendants().forEach(hideCharacterDescendant);
    const humanoid = character.FindFirstChildOfClass("Humanoid");
    if (!humanoid) return;
    humanoid.WalkSpeed = 0;
    humanoid.JumpPower = 0;
    humanoid.JumpHeight = 0;
    humanoid.AutoRotate = false;
    humanoid.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None;
}

function watchCharacter(character: Model): void {
    character.DescendantAdded.Connect(hideCharacterDescendant);
    hideAvatar(character);
    task.delay(0.5, () => hideAvatar(character));
    task.delay(1.5, () => hideAvatar(character));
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

function render(): void {
    if (!currentState) return;
    renderGardenHud(hud, currentState, selectedPot, selectedSpecies, noticeText);
    updatePotFeedback(currentState, selectedPot, os.clock());
}

function actionError(reason: string | undefined): string {
    if (reason === "insufficient-compost") return "Gather a little more compost first.";
    if (reason === "already-watered") return "This flower already had a fresh sip.";
    if (reason === "growing") return "This little flower needs more time.";
    return "That little plant needs a moment.";
}

function request(action: ClientRequest): void {
    const previousPot = action.action === "harvest" ? currentState?.pots[action.potIndex - 1] : undefined;
    const [ok, value] = pcall(() => remote.InvokeServer(action));
    if (!ok) {
        if (action.action === "get") deferCompletionRefresh();
        noticeText = "The garden is waking up. Tap again in a moment.";
        hud.notice.Text = noticeText;
        return;
    }
    const response = parseResponse(value);
    if (!response) {
        if (action.action === "get") deferCompletionRefresh();
        noticeText = "The garden lost its place. Please try again.";
        hud.notice.Text = noticeText;
        return;
    }
    if (!response.ok && action.action === "get") {
        deferCompletionRefresh();
        noticeText = "The garden is still checking on that flower.";
        hud.notice.Text = noticeText;
        return;
    }
    currentState = response.state;
    const now = os.clock();
    currentState.pots.forEach((pot) => {
        completionRequested.delete(pot.index);
        if (pot.state === "growing") {
            growthEndsAt.set(pot.index, now + pot.remainingSeconds);
            completionRetryAt.delete(pot.index);
            completionRetryDelay.delete(pot.index);
        } else {
            growthEndsAt.delete(pot.index);
            completionRetryAt.delete(pot.index);
            completionRetryDelay.delete(pot.index);
        }
    });
    if (!response.ok) noticeText = actionError(response.error);
    else if (action.action === "plant") {
        const species = getPlantSpecies(action.speciesId);
        noticeText = `${species?.name ?? "A flower"} is taking root!`;
        playGardenMoment(plantFolder, action.potIndex, "seed");
    } else if (action.action === "water") {
        noticeText = "A fresh sip! Growing a little faster.";
        playGardenMoment(plantFolder, action.potIndex, "water");
    } else if (action.action === "harvest") {
        const species = getPlantSpecies(previousPot?.speciesId);
        noticeText = `Collected ${species?.name ?? "a flower"}! Compost added.`;
        playGardenMoment(plantFolder, action.potIndex, "harvest");
    }
    updatePlantVisuals(plantFolder, currentState, now);
    render();
}

function selectedStatus(): SessionView["pots"][number] | undefined {
    return currentState?.pots[selectedPot - 1];
}

hud.actionButton.Activated.Connect(() => {
    const status = selectedStatus();
    if (!status) return;
    if (status.state === "empty") request({ action: "plant", potIndex: selectedPot, speciesId: selectedSpecies });
    else if (status.state === "ready") request({ action: "harvest", potIndex: selectedPot });
});

hud.waterButton.Activated.Connect(() => {
    const status = selectedStatus();
    if (status?.state === "growing" && !status.watered) request({ action: "water", potIndex: selectedPot });
});

PLANT_CATALOG.forEach((species) => {
    hud.speciesButtons[species.id].Activated.Connect(() => {
        selectedSpecies = species.id;
        noticeText = `${species.name} seeds · ${species.seedCost} compost`;
        render();
    });
});

runService.BindToRenderStep("PocketBiomeCameraLock", Enum.RenderPriority.Camera.Value + 1, configureCamera);
setQuietChrome();
bindPotSelection(workspace, (index) => {
    selectedPot = index;
    noticeText = `Pot ${index} selected.`;
    render();
});
if (player.Character) watchCharacter(player.Character);
player.CharacterAdded.Connect(watchCharacter);
request({ action: "get" });

runService.Heartbeat.Connect(() => {
    const now = os.clock();
    if (now - lastAvatarRefresh >= 1) {
        lastAvatarRefresh = now;
        const character = player.Character;
        if (character) hideAvatar(character);
    }
    if (!currentState) return;
    let needsRefresh = false;
    currentState.pots.forEach((pot) => {
        if (pot.state !== "growing") return;
        const endTime = growthEndsAt.get(pot.index) ?? now + pot.remainingSeconds;
        growthEndsAt.set(pot.index, endTime);
        const secondsLeft = endTime - now;
        if (secondsLeft <= 0) {
            pot.remainingSeconds = 0;
            const retryAt = completionRetryAt.get(pot.index) ?? now;
            if (now >= retryAt && !completionRequested.has(pot.index)) {
                completionRequested.add(pot.index);
                needsRefresh = true;
            }
        } else {
            pot.remainingSeconds = math.ceil(secondsLeft);
        }
    });
    if (now - lastVisualRefresh >= 0.12) {
        lastVisualRefresh = now;
        updatePlantVisuals(plantFolder, currentState, now);
        render();
    }
    if (needsRefresh) request({ action: "get" });
});
