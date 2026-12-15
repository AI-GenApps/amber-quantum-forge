import {
    DECORATION_CATALOG,
    PLANT_CATALOG,
    POT_COUNT,
    type PlantId,
} from "../shared/game-rules";
import { configureHudLayout } from "./hud-layout";
import { palette, seedColors } from "./hud-theme";

export type GardenHudActions = {
    onSelectPot: (index: number) => void;
    onSelectSpecies: (id: PlantId) => void;
    onDecorate: (decorationId: string) => void;
    onHome: () => void;
    onVisit: () => void;
};

export type GardenHud = {
    actionButton: TextButton;
    waterButton: TextButton;
    potButton: TextButton;
    seedButton: TextButton;
    decorateButton: TextButton;
    homeButton: TextButton;
    visitButton: TextButton;
    potChoices: TextButton[];
    speciesChoices: Record<PlantId, TextButton>;
    decorationChoices: Record<string, TextButton>;
    albumValue: TextLabel;
    compostValue: TextLabel;
    notice: TextLabel;
    choicePanel: Frame;
    choiceTitle: TextLabel;
    choiceList: ScrollingFrame;
    pickerMode: () => PickerMode;
};

export type PickerMode = "pots" | "seeds" | "decorations";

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

function makeFrame(parent: Instance, name: string, position: UDim2, size: UDim2, color: Color3): Frame {
    const frame = new Instance("Frame");
    frame.Name = name;
    frame.Position = position;
    frame.Size = size;
    frame.BackgroundColor3 = color;
    frame.Parent = parent;
    return frame;
}

function makeLabel(parent: Instance, name: string, text: string, position: UDim2, size: UDim2, textSize: number, color: Color3): TextLabel {
    const label = new Instance("TextLabel");
    label.Name = name;
    label.Text = text;
    label.Position = position;
    label.Size = size;
    label.BackgroundTransparency = 1;
    label.TextColor3 = color;
    label.Font = Enum.Font.GothamMedium;
    label.TextSize = textSize;
    label.TextWrapped = true;
    label.TextXAlignment = Enum.TextXAlignment.Left;
    label.TextYAlignment = Enum.TextYAlignment.Center;
    label.Parent = parent;
    return label;
}

function makeButton(parent: Instance, name: string, text: string, color: Color3, textColor = palette.ink): TextButton {
    const button = new Instance("TextButton");
    button.Name = name;
    button.Text = text;
    button.BackgroundColor3 = color;
    button.TextColor3 = textColor;
    button.Font = Enum.Font.GothamBold;
    button.TextSize = 14;
    button.TextWrapped = true;
    button.AutoButtonColor = true;
    button.Selectable = true;
    button.Active = true;
    addCorner(button, 12);
    addStroke(button, Color3.fromRGB(255, 250, 229), 0.3);
    button.Parent = parent;
    return button;
}

function addStatLabel(parent: Instance, name: string, text: string, position: UDim2, size: UDim2, valueColor: Color3): TextLabel {
    const label = makeLabel(parent, name, text, position, size, 14, valueColor);
    label.Font = Enum.Font.GothamBold;
    label.TextWrapped = false;
    return label;
}

function makeChoiceList(parent: Instance): ScrollingFrame {
    const list = new Instance("ScrollingFrame");
    list.Name = "GardenChoices";
    list.Position = UDim2.fromOffset(10, 54);
    list.Size = new UDim2(1, -20, 1, -64);
    list.BackgroundTransparency = 1;
    list.BorderSizePixel = 0;
    list.ScrollBarThickness = 4;
    list.ScrollBarImageColor3 = palette.gold;
    list.ScrollingDirection = Enum.ScrollingDirection.Y;
    list.CanvasSize = UDim2.fromOffset(0, 0);
    list.AutomaticCanvasSize = Enum.AutomaticSize.Y;
    list.Active = true;
    list.Parent = parent;
    const grid = new Instance("UIGridLayout");
    grid.CellSize = new UDim2(0.5, -5, 0, 50);
    grid.CellPadding = UDim2.fromOffset(6, 6);
    grid.SortOrder = Enum.SortOrder.LayoutOrder;
    grid.Parent = list;
    return list;
}

function makeChoices(list: ScrollingFrame, actions: GardenHudActions, closePicker: () => void): {
    potChoices: TextButton[];
    speciesChoices: Record<PlantId, TextButton>;
    decorationChoices: Record<string, TextButton>;
} {
    const potChoices: TextButton[] = [];
    for (let index = 1; index <= POT_COUNT; index += 1) {
        const button = makeButton(list, `PotChoice${index}`, `POT ${index}`, palette.paper);
        button.ZIndex = 32;
        button.LayoutOrder = index;
        button.Activated.Connect(() => {
            actions.onSelectPot(index);
            closePicker();
        });
        potChoices.push(button);
    }
    const speciesChoices = {} as Record<PlantId, TextButton>;
    PLANT_CATALOG.forEach((species, index) => {
        const button = makeButton(list, `SeedChoice${species.id}`, species.name, seedColors[species.id]);
        button.ZIndex = 32;
        button.LayoutOrder = POT_COUNT + index + 1;
        button.Activated.Connect(() => {
            actions.onSelectSpecies(species.id);
            closePicker();
        });
        speciesChoices[species.id] = button;
    });
    const decorationChoices: Record<string, TextButton> = {};
    DECORATION_CATALOG.forEach((decoration, index) => {
        const button = makeButton(list, `DecorationChoice${decoration.id}`, decoration.name, Color3.fromRGB(225, 216, 187));
        button.ZIndex = 32;
        button.LayoutOrder = POT_COUNT + PLANT_CATALOG.size() + index + 1;
        button.Activated.Connect(() => {
            actions.onDecorate(decoration.id);
            closePicker();
        });
        decorationChoices[decoration.id] = button;
    });
    return { potChoices, speciesChoices, decorationChoices };
}

export function createGardenHud(playerGui: PlayerGui, actions: GardenHudActions): GardenHud {
    const gui = new Instance("ScreenGui");
    gui.Name = "PocketBiomeUI";
    gui.ResetOnSpawn = false;
    gui.IgnoreGuiInset = false;
    gui.DisplayOrder = 20;
    gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling;
    gui.Parent = playerGui;
    const canvas = makeFrame(gui, "Canvas", UDim2.fromScale(0, 0), UDim2.fromScale(1, 1), palette.paper);
    canvas.BackgroundTransparency = 1;
    const header = makeFrame(canvas, "Header", UDim2.fromOffset(12, 8), new UDim2(1, -24, 0, 68), palette.paper);
    addCorner(header, 18);
    addStroke(header, palette.border, 0.12);
    const title = makeLabel(header, "GameTitle", "Pocket Biome", UDim2.fromOffset(12, 3), new UDim2(0.58, -8, 0, 30), 24, palette.ink);
    title.Font = Enum.Font.Garamond;
    const albumValue = addStatLabel(header, "AlbumValue", "FLOWERS 0 / 8", UDim2.fromOffset(12, 43), UDim2.fromOffset(98, 18), palette.ink);
    const compostValue = addStatLabel(header, "CompostValue", "COMPOST 0", UDim2.fromOffset(111, 43), UDim2.fromOffset(76, 18), palette.leaf);
    const homeButton = makeButton(header, "HomeGarden", "HOME", Color3.fromRGB(225, 216, 187));
    homeButton.Position = new UDim2(1, -112, 0, 8);
    homeButton.Size = UDim2.fromOffset(52, 44);
    homeButton.Activated.Connect(actions.onHome);
    const visitButton = makeButton(header, "VisitGarden", "VISIT", palette.leaf, palette.paper);
    visitButton.Position = new UDim2(1, -56, 0, 8);
    visitButton.Size = UDim2.fromOffset(48, 44);
    visitButton.Activated.Connect(actions.onVisit);

    const dock = makeFrame(canvas, "GardenDock", new UDim2(0, 12, 1, -88), new UDim2(1, -24, 0, 76), palette.paper);
    addCorner(dock, 18);
    addStroke(dock, palette.border, 0.12);
    const notice = makeLabel(dock, "GardenNotice", "Choose a pot and seed to begin.", UDim2.fromOffset(10, 3), new UDim2(1, -20, 0, 20), 14, palette.ink);
    const potButton = makeButton(dock, "OpenPots", "POT 1", Color3.fromRGB(244, 236, 210));
    const seedButton = makeButton(dock, "OpenSeeds", "MOSS", seedColors.moss);
    const actionButton = makeButton(dock, "PotAction", "PLANT", palette.leaf, palette.paper);
    const waterButton = makeButton(dock, "Water", "WATER", Color3.fromRGB(195, 222, 221));
    const decorateButton = makeButton(dock, "Decorate", "DECOR", Color3.fromRGB(225, 216, 187));
    const controls = [potButton, seedButton, actionButton, waterButton, decorateButton];
    controls.forEach((button, index) => {
        button.Position = new UDim2(index / controls.size(), 2, 0, 27);
        button.Size = new UDim2(1 / controls.size(), -4, 0, 44);
    });

    const choicePanel = makeFrame(canvas, "GardenPicker", new UDim2(0.04, 0, 0, 178), new UDim2(0.92, 0, 1, -188), palette.paper);
    choicePanel.Visible = false;
    choicePanel.ZIndex = 30;
    addCorner(choicePanel, 18);
    addStroke(choicePanel, palette.border, 0.08);
    const choiceTitle = makeLabel(choicePanel, "PickerTitle", "Choose a pot", UDim2.fromOffset(12, 8), new UDim2(1, -120, 0, 32), 18, palette.ink);
    choiceTitle.Font = Enum.Font.GothamBold;
    choiceTitle.ZIndex = 31;
    const closePicker = makeButton(choicePanel, "ClosePicker", "CLOSE", Color3.fromRGB(225, 216, 187));
    closePicker.Position = new UDim2(1, -92, 0, 6);
    closePicker.Size = UDim2.fromOffset(80, 44);
    closePicker.ZIndex = 32;
    const choiceList = makeChoiceList(choicePanel);
    choiceList.ZIndex = 31;
    const closePickerPanel = (): void => {
        choicePanel.Visible = false;
    };
    const choices = makeChoices(choiceList, actions, closePickerPanel);
    let pickerMode: PickerMode = "pots";
    const openPicker = (mode: PickerMode): void => {
        pickerMode = mode;
        choicePanel.Visible = true;
        choiceTitle.Text = mode === "pots" ? "Choose a pot" : mode === "seeds" ? "Choose a seed" : "Add a garden detail";
        choiceList.CanvasPosition = Vector2.zero;
        choices.potChoices.forEach((button) => button.Visible = mode === "pots");
        PLANT_CATALOG.forEach((species) => choices.speciesChoices[species.id].Visible = mode === "seeds");
        DECORATION_CATALOG.forEach((decoration) => choices.decorationChoices[decoration.id].Visible = mode === "decorations");
    };
    closePicker.Activated.Connect(closePickerPanel);
    potButton.Activated.Connect(() => openPicker("pots"));
    seedButton.Activated.Connect(() => openPicker("seeds"));
    decorateButton.Activated.Connect(() => openPicker("decorations"));
    configureHudLayout(gui, header, dock, choicePanel, choiceList);
    return {
        actionButton,
        waterButton,
        potButton,
        seedButton,
        decorateButton,
        homeButton,
        visitButton,
        ...choices,
        albumValue,
        compostValue,
        notice,
        choicePanel,
        choiceTitle,
        choiceList,
        pickerMode: () => pickerMode,
    };
}
