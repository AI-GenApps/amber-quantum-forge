import {
    GROWTH_SECONDS,
    MOSSLING,
    POT_COUNT,
    POT_LAYOUT,
    type SessionView,
} from "../shared/game-rules";

type ClientRequest =
    | { action: "get" | "restart" }
    | { action: "plant"; potIndex: number; speciesId: string }
    | { action: "harvest"; potIndex: number };
type ServerResponse = { ok: boolean; state: SessionView; error: string | undefined };
type PlantModel = { stem: Part; leftLeaf: Part; rightLeaf: Part };

const players = game.GetService("Players");
const replicatedStorage = game.GetService("ReplicatedStorage");
const workspace = game.GetService("Workspace");
const player = players.LocalPlayer;
const playerGui = player.WaitForChild("PlayerGui") as PlayerGui;
const remote = replicatedStorage.WaitForChild("PocketBiomeRequest") as RemoteFunction;
const runService = game.GetService("RunService");
const plantModels = new Map<number, PlantModel>();
const growthEndsAt = new Map<number, number>();
const completionRequested = new Set<number>();
let currentState: SessionView | undefined;
let selectedPot = 1;
let noticeText = "Plant a Mossling. It will be ready after 10 seconds.";
let lastVisualRefresh = 0;

const colors = {
    ink: Color3.fromRGB(43, 79, 58),
    paper: Color3.fromRGB(239, 246, 232),
    card: Color3.fromRGB(252, 250, 240),
    leaf: Color3.fromRGB(117, 164, 99),
    soil: Color3.fromRGB(104, 79, 54),
    muted: Color3.fromRGB(97, 119, 95),
};

function makeLabel(parent: Instance, name: string, text: string, position: UDim2, size: UDim2, textSize: number): TextLabel {
    const label = new Instance("TextLabel");
    label.Name = name;
    label.Text = text;
    label.Position = position;
    label.Size = size;
    label.BackgroundTransparency = 1;
    label.TextColor3 = colors.ink;
    label.Font = Enum.Font.GothamMedium;
    label.TextSize = textSize;
    label.TextWrapped = true;
    label.TextXAlignment = Enum.TextXAlignment.Left;
    label.Parent = parent;
    return label;
}

function makeButton(parent: Instance, name: string, text: string, size: UDim2, background: Color3, textSize: number): TextButton {
    const button = new Instance("TextButton");
    button.Name = name;
    button.Text = text;
    button.Size = size;
    button.BackgroundColor3 = background;
    button.TextColor3 = colors.ink;
    button.Font = Enum.Font.GothamMedium;
    button.TextSize = textSize;
    button.TextWrapped = true;
    button.AutoButtonColor = true;
    button.Parent = parent;
    const corner = new Instance("UICorner");
    corner.CornerRadius = new UDim(0, 16);
    corner.Parent = button;
    return button;
}

function parseResponse(value: unknown): ServerResponse | undefined {
    if (!typeIs(value, "table")) return undefined;
    const candidate = value as { ok?: unknown; state?: unknown; error?: unknown };
    if (!typeIs(candidate.ok, "boolean") || !typeIs(candidate.state, "table")) return undefined;
    return candidate as ServerResponse;
}

const gui = new Instance("ScreenGui");
gui.Name = "PocketBiomeUI";
gui.ResetOnSpawn = false;
gui.IgnoreGuiInset = true;
gui.DisplayOrder = 10;
gui.Parent = playerGui;

const background = new Instance("Frame");
background.Name = "Background";
background.Size = UDim2.fromScale(1, 1);
background.BackgroundColor3 = colors.paper;
background.Parent = gui;

const header = new Instance("Frame");
header.Name = "SpeciesHeader";
header.Position = UDim2.fromOffset(16, 12);
header.Size = new UDim2(1, -32, 0, 104);
header.BackgroundColor3 = colors.card;
header.Parent = background;
const headerCorner = new Instance("UICorner");
headerCorner.CornerRadius = new UDim(0, 20);
headerCorner.Parent = header;
makeLabel(header, "GameTitle", "POCKET BIOME  ·  TERRARIUM", UDim2.fromOffset(14, 7), new UDim2(1, -28, 0, 21), 14);
makeLabel(header, "SpeciesTitle", `Meet ${MOSSLING.name}`, UDim2.fromOffset(14, 29), new UDim2(1, -28, 0, 32), 25);
makeLabel(header, "SpeciesNote", "A soft fern friend that spreads in cool shade.", UDim2.fromOffset(14, 64), new UDim2(1, -28, 0, 31), 14);

const totalsLabel = makeLabel(background, "AlbumAndCompost", "ALBUM 0/1     COMPOST 0", UDim2.fromOffset(22, 122), new UDim2(1, -44, 0, 29), 15);
totalsLabel.Font = Enum.Font.GothamBold;

const potGridFrame = new Instance("Frame");
potGridFrame.Name = "SixPotTerrarium";
potGridFrame.Position = UDim2.fromOffset(16, 158);
potGridFrame.Size = new UDim2(1, -32, 0, 238);
potGridFrame.BackgroundTransparency = 1;
potGridFrame.Parent = background;
const potGrid = new Instance("UIGridLayout");
potGrid.CellSize = new UDim2(0.32, 0, 0, 108);
potGrid.CellPadding = new UDim2(0.02, 0, 0, 10);
potGrid.SortOrder = Enum.SortOrder.LayoutOrder;
potGrid.Parent = potGridFrame;

const potButtons: TextButton[] = [];
for (let index = 1; index <= POT_COUNT; index += 1) {
    const button = makeButton(potGridFrame, `Pot${index}`, `POT ${index}\nEmpty`, new UDim2(), colors.card, 15);
    button.LayoutOrder = index;
    potButtons.push(button);
    button.Activated.Connect(() => {
        selectedPot = index;
        render();
    });
}

const noticeLabel = makeLabel(background, "Notice", noticeText, UDim2.fromOffset(22, 406), new UDim2(1, -44, 0, 43), 14);
makeLabel(background, "HarvestHint", "Harvest a ready Mossling for +2 compost and an album entry.", UDim2.fromOffset(22, 451), new UDim2(1, -44, 0, 34), 13);

const actions = new Instance("Frame");
actions.Name = "Actions";
actions.Position = new UDim2(0, 16, 1, -72);
actions.Size = new UDim2(1, -32, 0, 56);
actions.BackgroundTransparency = 1;
actions.Parent = background;
const actionButton = makeButton(actions, "PotAction", "Plant Mossling", new UDim2(0.64, -6, 1, 0), colors.leaf, 17);
const restartButton = makeButton(actions, "Restart", "Restart", new UDim2(0.36, -6, 1, 0), Color3.fromRGB(220, 230, 211), 15);
restartButton.Position = new UDim2(0.64, 6, 0, 0);

const localPlantFolder = new Instance("Folder");
localPlantFolder.Name = `MosslingVisuals${player.UserId}`;
localPlantFolder.Parent = workspace;

function isResponse(value: unknown): value is ServerResponse {
    return parseResponse(value) !== undefined;
}

function request(action: ClientRequest): void {
    const [ok, value] = pcall(() => remote.InvokeServer(action));
    if (!ok) {
        noticeText = "The terrarium could not reach the server. Tap to retry.";
        noticeLabel.Text = noticeText;
        return;
    }
    if (!isResponse(value)) {
        noticeText = "The terrarium returned an unreadable state. Try again.";
        noticeLabel.Text = noticeText;
        return;
    }
    const response = value;
    currentState = response.state;
    currentState.pots.forEach((pot) => {
        if (pot.state === "growing") {
            growthEndsAt.set(pot.index, os.clock() + pot.remainingSeconds);
            completionRequested.delete(pot.index);
        } else {
            growthEndsAt.delete(pot.index);
            completionRequested.delete(pot.index);
        }
    });
    if (!response.ok) noticeText = `The terrarium could not apply that action: ${response.error ?? "unknown error"}.`;
    else if (action.action === "plant") noticeText = "Mossling planted. Watch the shoot grow for 10 seconds.";
    else if (action.action === "harvest") noticeText = "Mossling added to the album. You earned +2 compost.";
    else if (action.action === "restart") noticeText = "A fresh six-pot terrarium is ready.";
    updatePlantVisuals(currentState);
    render();
}

function createPlantPart(name: string, shape: Enum.PartType): Part {
    const part = new Instance("Part");
    part.Name = name;
    part.Anchored = true;
    part.CanCollide = false;
    part.Material = Enum.Material.SmoothPlastic;
    part.Shape = shape;
    part.Color = colors.leaf;
    part.Parent = localPlantFolder;
    return part;
}

function updatePlantVisuals(state: SessionView): void {
    state.pots.forEach((pot) => {
        const existing = plantModels.get(pot.index);
        if (pot.state === "empty") {
            existing?.stem.Destroy();
            existing?.leftLeaf.Destroy();
            existing?.rightLeaf.Destroy();
            plantModels.delete(pot.index);
            return;
        }
        const point = POT_LAYOUT[pot.index - 1];
        if (!point) return;
        const model = existing ?? {
            stem: createPlantPart(`MosslingStem${pot.index}`, Enum.PartType.Block),
            leftLeaf: createPlantPart(`MosslingLeafLeft${pot.index}`, Enum.PartType.Ball),
            rightLeaf: createPlantPart(`MosslingLeafRight${pot.index}`, Enum.PartType.Ball),
        };
        plantModels.set(pot.index, model);
        const elapsed = GROWTH_SECONDS - pot.remainingSeconds;
        const height = 0.4 + (elapsed / GROWTH_SECONDS) * 1.8;
        const soilTop = 4.325;
        model.stem.Size = new Vector3(0.24, height, 0.24);
        model.stem.Position = new Vector3(point.x, soilTop + height / 2, point.z);
        model.leftLeaf.Size = new Vector3(0.72, 0.3, 0.42);
        model.leftLeaf.Position = new Vector3(point.x - 0.24, soilTop + height * 0.84, point.z);
        model.rightLeaf.Size = new Vector3(0.72, 0.3, 0.42);
        model.rightLeaf.Position = new Vector3(point.x + 0.24, soilTop + height * 0.84, point.z);
    });
}

function selectedStatus(): SessionView["pots"][number] | undefined {
    return currentState?.pots[selectedPot - 1];
}

function render(): void {
    if (!currentState) return;
    const albumCount = currentState.album["moss"] ?? 0;
    totalsLabel.Text = `ALBUM ${albumCount > 0 ? "1/1" : "0/1"}     COMPOST ${currentState.compost}`;
    currentState.pots.forEach((pot) => {
        const button = potButtons[pot.index - 1];
        if (!button) return;
        if (pot.state === "empty") button.Text = `POT ${pot.index}\nEmpty`;
        else if (pot.state === "growing") button.Text = `POT ${pot.index}\nGrowing · ${pot.remainingSeconds}s`;
        else button.Text = `POT ${pot.index}\nReady to harvest`;
        button.BackgroundColor3 = pot.index === selectedPot ? colors.leaf : colors.card;
        button.TextColor3 = pot.index === selectedPot ? Color3.fromRGB(255, 255, 255) : colors.ink;
    });
    const status = selectedStatus();
    if (status?.state === "empty") {
        actionButton.Text = "Plant Mossling";
        actionButton.Active = true;
        actionButton.BackgroundColor3 = colors.leaf;
    } else if (status?.state === "growing") {
        actionButton.Text = `Growing · ${status.remainingSeconds}s`;
        actionButton.Active = false;
        actionButton.BackgroundColor3 = Color3.fromRGB(208, 218, 198);
    } else if (status?.state === "ready") {
        actionButton.Text = "Harvest · +2 compost";
        actionButton.Active = true;
        actionButton.BackgroundColor3 = colors.leaf;
    }
    noticeLabel.Text = noticeText;
}

actionButton.Activated.Connect(() => {
    const status = selectedStatus();
    if (!status) return;
    if (status.state === "empty") request({ action: "plant", potIndex: selectedPot, speciesId: MOSSLING.id });
    else if (status.state === "ready") request({ action: "harvest", potIndex: selectedPot });
});

restartButton.Activated.Connect(() => {
    selectedPot = 1;
    request({ action: "restart" });
});

runService.Heartbeat.Connect(() => {
    if (!currentState) return;
    const now = os.clock();
    let needsServerRefresh = false;
    currentState.pots.forEach((pot) => {
        if (pot.state !== "growing") return;
        const endTime = growthEndsAt.get(pot.index) ?? now + pot.remainingSeconds;
        growthEndsAt.set(pot.index, endTime);
        const secondsLeft = endTime - now;
        if (secondsLeft <= 0) {
            pot.remainingSeconds = 0;
            if (!completionRequested.has(pot.index)) {
                completionRequested.add(pot.index);
                needsServerRefresh = true;
            }
        } else {
            const wholeSeconds = secondsLeft - (secondsLeft % 1);
            pot.remainingSeconds = wholeSeconds + (secondsLeft % 1 > 0 ? 1 : 0);
        }
    });
    if (now - lastVisualRefresh >= 0.2) {
        lastVisualRefresh = now;
        updatePlantVisuals(currentState);
        render();
    }
    if (needsServerRefresh) request({ action: "get" });
});

request({ action: "get" });
task.spawn(() => {
    while (gui.Parent) {
        task.wait(1);
        request({ action: "get" });
    }
});
