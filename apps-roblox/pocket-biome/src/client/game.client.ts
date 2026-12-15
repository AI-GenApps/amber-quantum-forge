import { MOSSLING, type SessionView } from "../shared/game-rules";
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
let currentState: SessionView | undefined;
let selectedPot = 1;
let noticeText = "Tap a pot to tend your tiny world";
let lastVisualRefresh = 0;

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
    camera.FieldOfView = 38;
    const target = new Vector3(0, 4.1, -0.3);
    const eye = portrait ? new Vector3(18, 22, 0) : new Vector3(0, 20, 23.5);
    camera.CFrame = CFrame.lookAt(eye, target);
    camera.Focus = new CFrame(target);
}

function hideAvatar(character: Model): void {
    character.GetDescendants().forEach((descendant) => {
        if (descendant.IsA("BasePart")) descendant.LocalTransparencyModifier = 1;
    });
    const humanoid = character.FindFirstChildOfClass("Humanoid");
    if (!humanoid) return;
    humanoid.WalkSpeed = 0;
    humanoid.JumpPower = 0;
    humanoid.JumpHeight = 0;
    humanoid.AutoRotate = false;
}

function render(): void {
    if (!currentState) return;
    renderGardenHud(hud, currentState, selectedPot, noticeText);
    updatePotFeedback(currentState, selectedPot, os.clock());
}

function request(action: ClientRequest): void {
    const [ok, value] = pcall(() => remote.InvokeServer(action));
    if (!ok) {
        noticeText = "The garden is waking up. Tap again in a moment.";
        hud.notice.Text = noticeText;
        return;
    }
    const response = parseResponse(value);
    if (!response) {
        noticeText = "The garden lost its place. Please try again.";
        hud.notice.Text = noticeText;
        return;
    }
    currentState = response.state;
    const now = os.clock();
    currentState.pots.forEach((pot) => {
        if (pot.state === "growing") {
            growthEndsAt.set(pot.index, now + pot.remainingSeconds);
            completionRequested.delete(pot.index);
        } else {
            growthEndsAt.delete(pot.index);
            completionRequested.delete(pot.index);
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

workspace.GetPropertyChangedSignal("CurrentCamera").Connect(configureCamera);
workspace.CurrentCamera?.GetPropertyChangedSignal("ViewportSize").Connect(configureCamera);
configureCamera();
setQuietChrome();
bindPotSelection(workspace, (index) => {
    selectedPot = index;
    noticeText = `Pot ${index} is ready for a little care.`;
    render();
});
if (player.Character) hideAvatar(player.Character);
player.CharacterAdded.Connect(hideAvatar);
request({ action: "get" });

runService.Heartbeat.Connect(() => {
    if (!currentState) return;
    const now = os.clock();
    let needsRefresh = false;
    currentState.pots.forEach((pot) => {
        if (pot.state !== "growing") return;
        const endTime = growthEndsAt.get(pot.index) ?? now + pot.remainingSeconds;
        growthEndsAt.set(pot.index, endTime);
        const secondsLeft = endTime - now;
        if (secondsLeft <= 0) {
            pot.remainingSeconds = 0;
            if (!completionRequested.has(pot.index)) {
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
