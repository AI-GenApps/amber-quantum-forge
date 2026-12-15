import { GROWTH_SECONDS, type SessionView } from "../shared/game-rules";

const palette = {
    ink: Color3.fromRGB(66, 55, 43),
    paper: Color3.fromRGB(250, 244, 221),
    paperShadow: Color3.fromRGB(77, 61, 43),
    border: Color3.fromRGB(190, 170, 131),
    clay: Color3.fromRGB(175, 91, 63),
    leaf: Color3.fromRGB(88, 126, 73),
    sage: Color3.fromRGB(222, 230, 198),
    gold: Color3.fromRGB(212, 157, 66),
    muted: Color3.fromRGB(124, 111, 86),
};

export type GardenHud = {
    actionButton: TextButton;
    restartButton: TextButton;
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

function addStroke(parent: Instance, color: Color3, transparency = 0): void {
    const stroke = new Instance("UIStroke");
    stroke.Color = color;
    stroke.Thickness = 1.2;
    stroke.Transparency = transparency;
    stroke.Parent = parent;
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
    label.Font = Enum.Font.GothamMedium;
    label.TextSize = textSize;
    label.TextScaled = true;
    label.TextWrapped = false;
    label.TextXAlignment = Enum.TextXAlignment.Left;
    label.TextYAlignment = Enum.TextYAlignment.Center;
    const constraint = new Instance("UITextSizeConstraint");
    constraint.MinTextSize = math.max(9, textSize - 3);
    constraint.MaxTextSize = textSize;
    constraint.Parent = label;
    label.Parent = parent;
    return label;
}

function makeButton(parent: Instance, name: string, text: string, position: UDim2, size: UDim2, color: Color3, textSize: number): TextButton {
    const button = new Instance("TextButton");
    button.Name = name;
    button.Text = text;
    button.Position = position;
    button.Size = size;
    button.BackgroundColor3 = color;
    button.TextColor3 = palette.paper;
    button.Font = Enum.Font.GothamBold;
    button.TextSize = textSize;
    button.TextScaled = true;
    button.TextWrapped = false;
    button.AutoButtonColor = true;
    button.Selectable = true;
    const constraint = new Instance("UITextSizeConstraint");
    constraint.MinTextSize = math.max(10, textSize - 4);
    constraint.MaxTextSize = textSize;
    constraint.Parent = button;
    addCorner(button, 15);
    addStroke(button, Color3.fromRGB(255, 245, 213), 0.72);
    button.Parent = parent;
    return button;
}

function makeStatChip(parent: Instance, name: string, title: string, position: UDim2, valueColor: Color3): TextLabel {
    const chip = makeFrame(parent, `${name}Chip`, position, new UDim2(0.21, 0, 0, 48), Color3.fromRGB(244, 236, 210));
    addCorner(chip, 12);
    addStroke(chip, palette.border, 0.22);
    const heading = makeLabel(chip, `${name}Heading`, title, UDim2.fromOffset(8, 4), new UDim2(1, -16, 0, 15), 10, palette.muted);
    heading.Font = Enum.Font.GothamBold;
    const value = makeLabel(chip, `${name}Value`, "0", UDim2.fromOffset(8, 19), new UDim2(1, -16, 0, 24), 18, valueColor);
    value.Font = Enum.Font.GothamBold;
    return value;
}

export function createGardenHud(playerGui: PlayerGui): GardenHud {
    const gui = new Instance("ScreenGui");
    gui.Name = "PocketBiomeUI";
    gui.ResetOnSpawn = false;
    gui.IgnoreGuiInset = true;
    gui.DisplayOrder = 20;
    gui.Parent = playerGui;
    const canvas = makeFrame(gui, "Canvas", UDim2.fromScale(0, 0), UDim2.fromScale(1, 1), palette.paper, 1);
    const headerShadow = makeFrame(canvas, "HeaderShadow", UDim2.fromOffset(17, 19), new UDim2(1, -34, 0, 76), palette.paperShadow, 0.73);
    addCorner(headerShadow, 18);
    const header = makeFrame(canvas, "Header", UDim2.fromOffset(16, 14), new UDim2(1, -32, 0, 76), palette.paper);
    addCorner(header, 18);
    addStroke(header, palette.border, 0.12);
    const kicker = makeLabel(header, "Kicker", "TINY HABITAT", UDim2.fromOffset(16, 7), new UDim2(0.43, 0, 0, 15), 10, palette.clay);
    kicker.Font = Enum.Font.GothamBold;
    const title = makeLabel(header, "GameTitle", "Pocket Biome", UDim2.fromOffset(15, 22), new UDim2(0.44, 0, 0, 30), 27);
    title.Font = Enum.Font.Garamond;
    const subtitle = makeLabel(header, "SpeciesNote", "Meet the Mossling", UDim2.fromOffset(16, 52), new UDim2(0.43, 0, 0, 15), 11, palette.muted);
    subtitle.Font = Enum.Font.Gotham;
    const albumValue = makeStatChip(header, "Album", "ALBUM", new UDim2(0.53, 0, 0, 14), palette.ink);
    const compostValue = makeStatChip(header, "Compost", "COMPOST", new UDim2(0.77, 0, 0, 14), palette.leaf);
    const footerShadow = makeFrame(canvas, "FooterShadow", new UDim2(0, 17, 1, -111), new UDim2(1, -34, 0, 96), palette.paperShadow, 0.72);
    addCorner(footerShadow, 18);
    const footer = makeFrame(canvas, "GardenDock", new UDim2(0, 16, 1, -116), new UDim2(1, -32, 0, 96), palette.paper);
    addCorner(footer, 18);
    addStroke(footer, palette.border, 0.12);
    const selectedTitle = makeLabel(footer, "SelectedPot", "Pot 1 · Empty", UDim2.fromOffset(15, 8), new UDim2(0.35, 0, 0, 25), 16);
    selectedTitle.Font = Enum.Font.Garamond;
    selectedTitle.TextSize = 19;
    selectedTitle.TextScaled = true;
    const selectedStatus = makeLabel(footer, "SelectedStatus", "Tap a pot in the garden", UDim2.fromOffset(15, 34), new UDim2(0.35, 0, 0, 22), 12, palette.muted);
    const progressTrack = makeFrame(footer, "GrowthTrack", UDim2.fromOffset(15, 68), new UDim2(0.35, 0, 0, 7), Color3.fromRGB(224, 214, 184));
    addCorner(progressTrack, 4);
    const progressFill = makeFrame(progressTrack, "GrowthFill", UDim2.fromScale(0, 0), UDim2.fromScale(0, 1), palette.leaf);
    addCorner(progressFill, 4);
    const actionButton = makeButton(footer, "PotAction", "Plant Mossling", new UDim2(0.39, 0, 0, 14), new UDim2(0.43, 0, 0, 68), palette.leaf, 17);
    const restartButton = makeButton(footer, "Restart", "Reset", new UDim2(0.84, 0, 0, 14), new UDim2(0.14, -8, 0, 68), Color3.fromRGB(155, 105, 77), 14);
    const noticeFrame = makeFrame(canvas, "NoticePill", new UDim2(0.12, 0, 1, -146), new UDim2(0.76, 0, 0, 25), palette.paper, 0.02);
    addCorner(noticeFrame, 12);
    addStroke(noticeFrame, palette.border, 0.24);
    const notice = makeLabel(noticeFrame, "Notice", "Tap a pot to tend your tiny world", UDim2.fromOffset(10, 2), new UDim2(1, -20, 0, 21), 12, palette.ink);
    notice.TextXAlignment = Enum.TextXAlignment.Center;
    return { actionButton, restartButton, albumValue, compostValue, selectedTitle, selectedStatus, progressFill, notice };
}

export function renderGardenHud(hud: GardenHud, state: SessionView, selectedPot: number, noticeText: string): void {
    const albumCount = state.album.moss ?? 0;
    const status = state.pots[selectedPot - 1];
    hud.albumValue.Text = albumCount > 0 ? "1 / 1" : "0 / 1";
    hud.compostValue.Text = tostring(state.compost);
    hud.notice.Text = noticeText;
    if (!status) return;
    const friendly = status.state === "ready" ? "Ready" : status.state === "growing" ? "Growing" : "Empty";
    hud.selectedTitle.Text = `Pot ${selectedPot} · ${friendly}`;
    if (status.state === "empty") {
        hud.selectedStatus.Text = "Tap to plant a Mossling";
        hud.actionButton.Text = "Plant Mossling";
        hud.actionButton.Active = true;
        hud.actionButton.BackgroundColor3 = palette.leaf;
        hud.progressFill.Size = UDim2.fromScale(0, 1);
    } else if (status.state === "growing") {
        hud.selectedStatus.Text = `Taking root · ${status.remainingSeconds}s`;
        hud.actionButton.Text = `Growing · ${status.remainingSeconds}s`;
        hud.actionButton.Active = false;
        hud.actionButton.BackgroundColor3 = Color3.fromRGB(150, 168, 126);
        hud.progressFill.Size = UDim2.fromScale(math.clamp(1 - status.remainingSeconds / GROWTH_SECONDS, 0.06, 1), 1);
    } else {
        hud.selectedStatus.Text = "Ready for a gentle harvest";
        hud.actionButton.Text = "Harvest · +2 compost";
        hud.actionButton.Active = true;
        hud.actionButton.BackgroundColor3 = palette.clay;
        hud.progressFill.Size = UDim2.fromScale(1, 1);
    }
}
