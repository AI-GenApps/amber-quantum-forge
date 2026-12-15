import { MOSSLING, type SessionView } from "../shared/game-rules";
import { nextCompletionRetryDelay } from "../shared/retry-policy";
import { createGardenHud, renderGardenHud } from "./hud";
import { updatePlantVisuals } from "./plant-visuals";
import { bindPotSelection, updatePotFeedback } from "./pot-feedback";

type ClientRequest =
    | { action: "get" | "restart" }
    | { action: "plant"; potIndex: number; speciesId: string }
    | { action: "harvest"; potIndex: number };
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
let noticeText = "Tap a pot to tend your tiny world";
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
                starterGui.SetCoreGuiEnabled(Enum.CoreGuiType.All, false);
                starterGui.SetCore("TopbarEnabled", false);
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
    const portrait = viewport.X / math.max(viewport.Y, 1) < 0.82;
    camera.CameraType = Enum.CameraType.Scriptable;
    camera.FieldOfViewMode = Enum.FieldOfViewMode.Vertical;
    camera.FieldOfView = portrait ? 56 : 38;
    const target = new Vector3(0, 1.2, -0.3);
    const eye = portrait ? new Vector3(18, 22.5, 0) : new Vector3(0, 18, 22);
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
    renderGardenHud(hud, currentState, selectedPot, noticeText);
    updatePotFeedback(currentState, selectedPot, os.clock());
}

function request(action: ClientRequest): void {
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
        noticeText = "The garden is still checking on that Mossling.";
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
    if (!response.ok) noticeText = "That pot needs a little more time.";
    else if (action.action === "plant") noticeText = "Roots down. Watch the leaves unfold.";
    else if (action.action === "harvest") noticeText = "Gathered! +2 compost and a new album entry.";
    else if (action.action === "restart") noticeText = "A fresh little world awaits.";
    updatePlantVisuals(plantFolder, currentState);
    render();
}

function selectedStatus(): SessionView["pots"][number] | undefined {
    return currentState?.pots[selectedPot - 1];
}

hud.actionButton.Activated.Connect(() => {
    const status = selectedStatus();
    if (!status) return;
    if (status.state === "empty") request({ action: "plant", potIndex: selectedPot, speciesId: MOSSLING.id });
    else if (status.state === "ready") request({ action: "harvest", potIndex: selectedPot });
});

hud.restartButton.Activated.Connect(() => {
    selectedPot = 1;
    request({ action: "restart" });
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
    if (now - lastVisualRefresh >= 0.16) {
        lastVisualRefresh = now;
        updatePlantVisuals(plantFolder, currentState);
        render();
    }
    if (needsRefresh) request({ action: "get" });
});
