import {
    getPlantSpecies,
    PLANT_CATALOG,
    PLANT_COUNT,
    WATER_COST,
    type PlantId,
    type SessionView,
} from "../shared/game-rules";
import { configureHudLayout } from "./hud-layout";

const palette = {
    ink: Color3.fromRGB(66, 55, 43),
    paper: Color3.fromRGB(250, 244, 221),
    border: Color3.fromRGB(190, 170, 131),
    clay: Color3.fromRGB(175, 91, 63),
    leaf: Color3.fromRGB(88, 126, 73),
    gold: Color3.fromRGB(212, 157, 66),
    muted: Color3.fromRGB(124, 111, 86),
    sage: Color3.fromRGB(222, 230, 198),
};

const seedColors: Record<PlantId, Color3> = {
    moss: Color3.fromRGB(204, 219, 177),
    sun: Color3.fromRGB(239, 207, 126),
    moon: Color3.fromRGB(202, 194, 224),
    rose: Color3.fromRGB(231, 183, 170),
};

export type GardenHud = {
    actionButton: TextButton;
    waterButton: TextButton;
    speciesButtons: Record<PlantId, TextButton>;
    albumValue: TextLabel;
    compostValue: TextLabel;
    selectedTitle: TextLabel;
    selectedStatus: TextLabel;
    progressFill: Frame;
    notice: TextLabel;
};

function addCorner(parent: Instance, radius: number): void {
    const corner = new Instance("UICorner");
    corner.CornerRadius = new UDim(0, radius);
    corner.Parent = parent;
}

function addStroke(parent: Instance, color: Color3, transparency = 0): UIStroke {
    const stroke = new Instance("UIStroke");
    stroke.Color = color;
    stroke.Thickness = 1.2;
    stroke.Transparency = transparency;
    stroke.Parent = parent;
    return stroke;
}

function makeFrame(parent: Instance, name: string, position: UDim2, size: UDim2, color: Color3, transparency = 0): Frame {
    const frame = new Instance("Frame");
    frame.Name = name;
    frame.Position = position;
    frame.Size = size;
    frame.BackgroundColor3 = color;
    frame.BackgroundTransparency = transparency;
    frame.Parent = parent;
    return frame;
}

function makeLabel(
    parent: Instance,
    name: string,
    text: string,
    position: UDim2,
    size: UDim2,
    textSize: number,
    color = palette.ink,
): TextLabel {
    const label = new Instance("TextLabel");
    label.Name = name;
    label.Text = text;
    label.Position = position;
    label.Size = size;
    label.BackgroundTransparency = 1;
    label.TextColor3 = color;
    label.TextStrokeTransparency = 1;
    label.Font = Enum.Font.GothamMedium;
    label.TextSize = textSize;
    label.TextScaled = true;
    label.TextWrapped = false;
    label.TextXAlignment = Enum.TextXAlignment.Left;
    label.TextYAlignment = Enum.TextYAlignment.Center;
    const constraint = new Instance("UITextSizeConstraint");
    constraint.MinTextSize = math.max(8, textSize - 4);
    constraint.MaxTextSize = textSize;
    constraint.Parent = label;
    label.Parent = parent;
    return label;
}

function makeButton(
    parent: Instance,
    name: string,
    text: string,
    position: UDim2,
    size: UDim2,
    color: Color3,
    textSize: number,
    textColor = palette.ink,
): TextButton {
    const button = new Instance("TextButton");
    button.Name = name;
    button.Text = text;
    button.Position = position;
    button.Size = size;
    button.BackgroundColor3 = color;
    button.TextColor3 = textColor;
    button.TextStrokeTransparency = 1;
    button.Font = Enum.Font.GothamBold;
    button.TextSize = textSize;
    button.TextScaled = true;
    button.TextWrapped = true;
    button.AutoButtonColor = true;
    button.Selectable = true;
    const constraint = new Instance("UITextSizeConstraint");
    constraint.MinTextSize = math.max(8, textSize - 5);
    constraint.MaxTextSize = textSize;
    constraint.Parent = button;
    addCorner(button, 13);
    addStroke(button, Color3.fromRGB(255, 250, 229), 0.35);
    button.Parent = parent;
    return button;
}

function makeStatChip(parent: Instance, name: string, title: string, position: UDim2, valueColor: Color3): TextLabel {
    const chip = makeFrame(parent, `${name}Chip`, position, new UDim2(0.2, -5, 0, 50), Color3.fromRGB(244, 236, 210));
    addCorner(chip, 12);
    addStroke(chip, palette.border, 0.22);
    const heading = makeLabel(chip, `${name}Heading`, title, UDim2.fromOffset(8, 4), new UDim2(1, -16, 0, 15), 10, palette.muted);
    heading.Font = Enum.Font.GothamBold;
    const value = makeLabel(chip, `${name}Value`, "0", UDim2.fromOffset(8, 19), new UDim2(1, -16, 0, 24), 18, valueColor);
    value.Font = Enum.Font.GothamBold;
    return value;
}

function addSpeciesButtons(parent: Instance): Record<PlantId, TextButton> {
    const buttons = {} as Record<PlantId, TextButton>;
    PLANT_CATALOG.forEach((species, index) => {
        const button = makeButton(
            parent,
            `Seed${species.id}`,
            `${species.name} · ${species.seedCost === 0 ? "FREE" : species.seedCost}`,
            new UDim2(index * 0.25, 4, 0, 5),
            new UDim2(0.25, -7, 1, -10),
            seedColors[species.id],
            13,
        );
        buttons[species.id] = button;
    });
    return buttons;
}

export function createGardenHud(playerGui: PlayerGui): GardenHud {
    const gui = new Instance("ScreenGui");
    gui.Name = "PocketBiomeUI";
    gui.ResetOnSpawn = false;
    gui.IgnoreGuiInset = false;
    gui.DisplayOrder = 20;
    gui.Parent = playerGui;
    const scale = new Instance("UIScale");
    scale.Parent = gui;
    const canvas = makeFrame(gui, "Canvas", UDim2.fromScale(0, 0), UDim2.fromScale(1, 1), palette.paper, 1);
    const header = makeFrame(canvas, "Header", UDim2.fromOffset(12, 10), new UDim2(1, -24, 0, 68), palette.paper);
    addCorner(header, 18);
    addStroke(header, palette.border, 0.12);
    const kicker = makeLabel(header, "Kicker", "A LITTLE WORLD TO GROW", UDim2.fromOffset(14, 5), new UDim2(0.46, 0, 0, 14), 10, palette.clay);
    kicker.Font = Enum.Font.GothamBold;
    const title = makeLabel(header, "GameTitle", "Pocket Biome", UDim2.fromOffset(13, 21), new UDim2(0.46, 0, 0, 34), 27);
    title.Font = Enum.Font.Garamond;
    const albumValue = makeStatChip(header, "Album", "FLOWERS", new UDim2(0.56, 0, 0, 9), palette.ink);
    const compostValue = makeStatChip(header, "Compost", "COMPOST", new UDim2(0.78, 0, 0, 9), palette.leaf);
    const seedTray = makeFrame(canvas, "SeedTray", new UDim2(0, 12, 1, -178), new UDim2(1, -24, 0, 52), palette.paper);
    addCorner(seedTray, 15);
    addStroke(seedTray, palette.border, 0.12);
    const speciesButtons = addSpeciesButtons(seedTray);
    const dock = makeFrame(canvas, "GardenDock", new UDim2(0, 12, 1, -116), new UDim2(1, -24, 0, 100), palette.paper);
    addCorner(dock, 18);
    addStroke(dock, palette.border, 0.12);
    const selectedTitle = makeLabel(dock, "SelectedPot", "Pot 1 · Empty", UDim2.fromOffset(13, 8), new UDim2(0.33, -13, 0, 24), 17);
    selectedTitle.Font = Enum.Font.Garamond;
    const selectedStatus = makeLabel(dock, "SelectedStatus", "Pick a seed to begin", UDim2.fromOffset(13, 34), new UDim2(0.33, -13, 0, 24), 12, palette.muted);
    selectedStatus.TextWrapped = true;
    const progressTrack = makeFrame(dock, "GrowthTrack", UDim2.fromOffset(13, 70), new UDim2(0.32, -13, 0, 7), Color3.fromRGB(224, 214, 184));
    addCorner(progressTrack, 4);
    const progressFill = makeFrame(progressTrack, "GrowthFill", UDim2.fromScale(0, 0), UDim2.fromScale(0, 1), palette.leaf);
    addCorner(progressFill, 4);
    const actionButton = makeButton(dock, "PotAction", "Plant Flower", new UDim2(0.36, 0, 0, 14), new UDim2(0.39, -4, 0, 72), palette.leaf, 16, palette.paper);
    const waterButton = makeButton(dock, "Water", "Water · 1 compost", new UDim2(0.77, 2, 0, 14), new UDim2(0.22, -14, 0, 72), Color3.fromRGB(195, 222, 221), 13);
    const noticeFrame = makeFrame(canvas, "NoticePill", new UDim2(0.12, 0, 1, -210), new UDim2(0.76, 0, 0, 25), palette.paper);
    addCorner(noticeFrame, 12);
    addStroke(noticeFrame, palette.border, 0.24);
    const notice = makeLabel(noticeFrame, "Notice", "Pick a seed, then tap a little pot", UDim2.fromOffset(10, 2), new UDim2(1, -20, 0, 21), 12, palette.ink);
    notice.TextXAlignment = Enum.TextXAlignment.Center;
    configureHudLayout(gui, scale, canvas, header, kicker, title, seedTray, noticeFrame, notice);
    return { actionButton, waterButton, speciesButtons, albumValue, compostValue, selectedTitle, selectedStatus, progressFill, notice };
}

function discoveredCount(album: Record<string, number>): number {
    let count = 0;
    PLANT_CATALOG.forEach((species) => {
        if ((album[species.id] ?? 0) > 0) count += 1;
    });
    return count;
}

export function renderGardenHud(hud: GardenHud, state: SessionView, selectedPot: number, selectedSpecies: PlantId, noticeText: string): void {
    const status = state.pots[selectedPot - 1];
    const species = getPlantSpecies(selectedSpecies) ?? PLANT_CATALOG[0];
    hud.albumValue.Text = `${discoveredCount(state.album)} / ${PLANT_COUNT}`;
    hud.compostValue.Text = tostring(state.compost);
    hud.notice.Text = noticeText;
    PLANT_CATALOG.forEach((entry) => {
        const button = hud.speciesButtons[entry.id];
        button.BackgroundColor3 = seedColors[entry.id];
        const stroke = button.FindFirstChildOfClass("UIStroke");
        if (!stroke) return;
        stroke.Color = entry.id === selectedSpecies ? palette.gold : Color3.fromRGB(255, 250, 229);
        stroke.Thickness = entry.id === selectedSpecies ? 2.5 : 1.2;
    });
    if (!status) return;
    const friendly = status.state === "ready" ? "Ready" : status.state === "growing" ? "Growing" : "Empty";
    hud.selectedTitle.Text = `Pot ${selectedPot} · ${friendly}`;
    if (status.state === "empty") {
        hud.selectedStatus.Text = `${species.name} seed · ${species.seedCost === 0 ? "free" : `${species.seedCost} compost`}`;
        hud.actionButton.Text = state.compost < species.seedCost ? "Need more compost" : `Plant · ${species.name}`;
        hud.actionButton.Active = state.compost >= species.seedCost;
        hud.actionButton.BackgroundColor3 = palette.leaf;
        hud.progressFill.Size = UDim2.fromScale(0, 1);
        hud.waterButton.Text = "Water";
        hud.waterButton.Active = false;
        hud.waterButton.BackgroundColor3 = palette.sage;
    } else if (status.state === "growing") {
        hud.selectedStatus.Text = status.watered ? `Fresh sip · ${status.remainingSeconds}s left` : `Growing · ${status.remainingSeconds}s left`;
        hud.actionButton.Text = `Growing · ${status.remainingSeconds}s`;
        hud.actionButton.Active = false;
        hud.actionButton.BackgroundColor3 = Color3.fromRGB(150, 168, 126);
        const plantedSpecies = getPlantSpecies(status.speciesId);
        const progress = plantedSpecies ? 1 - status.remainingSeconds / plantedSpecies.growthSeconds : 0;
        hud.progressFill.Size = UDim2.fromScale(math.clamp(progress, 0.06, 1), 1);
        hud.waterButton.Text = status.watered ? "Watered" : `Water · ${WATER_COST}`;
        hud.waterButton.Active = !status.watered && state.compost >= WATER_COST;
        hud.waterButton.BackgroundColor3 = hud.waterButton.Active ? Color3.fromRGB(155, 205, 207) : palette.sage;
    } else {
        const plantedSpecies = getPlantSpecies(status.speciesId);
        hud.selectedStatus.Text = `Ready to gather ${plantedSpecies?.name ?? "your flower"}`;
        hud.actionButton.Text = `Harvest · +${plantedSpecies?.compostReward ?? 0}`;
        hud.actionButton.Active = true;
        hud.actionButton.BackgroundColor3 = palette.clay;
        hud.progressFill.Size = UDim2.fromScale(1, 1);
        hud.waterButton.Text = "All grown";
        hud.waterButton.Active = false;
        hud.waterButton.BackgroundColor3 = palette.sage;
    }
}
