import { SLOT_ORDER, type GameSnapshot, type OutfitPiece, type OutfitSlot } from "../shared/game-rules";
import { createGarmentIcon, updateGarmentIcon } from "./garment-icon";
import { addCorner, addStroke, createButton, createFrame, createText, palette } from "./ui-kit";

type WardrobeCard = {
    button: TextButton;
    icon: Frame;
    title: TextLabel;
    detail: TextLabel;
    stroke: UIStroke;
};

export type WardrobeUI = {
    panel: Frame;
    eyebrow: TextLabel;
    slotButtons: Record<OutfitSlot, TextButton>;
    slotGrid: Frame;
    slotLayout: UIGridLayout;
    choiceTitle: TextLabel;
    list: ScrollingFrame;
    cardLayout: UIListLayout;
    cards: WardrobeCard[];
    activeSlot: OutfitSlot | undefined;
};

function createCard(parent: Instance, index: number, onChoose: (index: number) => void): WardrobeCard {
    const button = createButton(
        parent,
        `WardrobePiece${index + 1}`,
        "",
        new UDim2(0, 0, 0, 0),
        new UDim2(1, -6, 0, 84),
        palette.card,
        palette.ink,
    );
    button.Text = "";
    button.TextSize = 1;
    button.ClipsDescendants = true;
    const icon = createGarmentIcon(button, `PieceIllustration${index + 1}`);
    const title = createText(button, "PieceName", "", UDim2.fromOffset(80, 11), new UDim2(1, -92, 0, 28), 18, palette.ink, Enum.Font.Bodoni);
    const detail = createText(button, "PieceDetail", "", UDim2.fromOffset(80, 42), new UDim2(1, -92, 0, 22), 11, palette.muted, Enum.Font.GothamMedium);
    const stroke = addStroke(button, palette.line, 1, 0.15);
    button.Activated.Connect(() => onChoose(index));
    return { button, icon, title, detail, stroke };
}

function createSlotButtons(parent: Instance, onSelectSlot: (slot: OutfitSlot) => void): {
    buttons: Record<OutfitSlot, TextButton>;
    grid: Frame;
    layout: UIGridLayout;
} {
    const grid = createFrame(parent, "SlotGrid", UDim2.fromOffset(12, 57), new UDim2(1, -24, 0, 80), palette.card, 1);
    const layout = new Instance("UIGridLayout");
    layout.CellSize = new UDim2(0.333, -7, 0, 36);
    layout.CellPadding = UDim2.fromOffset(6, 6);
    layout.SortOrder = Enum.SortOrder.LayoutOrder;
    layout.Parent = grid;
    const buttons = {} as Record<OutfitSlot, TextButton>;
    let index = 0;
    for (const slot of SLOT_ORDER) {
        const button = createButton(grid, `Slot_${slot}`, string.upper(slot), new UDim2(), new UDim2(), palette.paper, palette.ink, 11);
        button.LayoutOrder = index;
        button.Parent = grid;
        button.Activated.Connect(() => onSelectSlot(slot));
        buttons[slot] = button;
        index += 1;
    }
    return { buttons, grid, layout };
}

export function createWardrobePanel(
    parent: Instance,
    onSelectSlot: (slot: OutfitSlot) => void,
    onChoose: (index: number) => void,
): WardrobeUI {
    const panel = createFrame(parent, "WardrobePanel", new UDim2(), new UDim2(), palette.card);
    addCorner(panel, 18);
    addStroke(panel, palette.line, 1, 0.05);
    const eyebrow = createText(panel, "WardrobeEyebrow", "RIVIERA CLOSET", UDim2.fromOffset(14, 9), new UDim2(1, -28, 0, 15), 10, palette.coral, Enum.Font.GothamBold);
    const choiceTitle = createText(panel, "WardrobeTitle", "Choose a top", UDim2.fromOffset(14, 26), new UDim2(1, -28, 0, 27), 21, palette.ink, Enum.Font.Bodoni);
    const slotParts = createSlotButtons(panel, onSelectSlot);
    const list = new Instance("ScrollingFrame");
    list.Name = "PieceList";
    list.Position = UDim2.fromOffset(12, 146);
    list.Size = new UDim2(1, -24, 0, 0);
    list.BackgroundTransparency = 1;
    list.BorderSizePixel = 0;
    list.ScrollBarThickness = 3;
    list.ScrollBarImageColor3 = palette.gold;
    list.Active = true;
    list.CanvasSize = UDim2.fromOffset(0, 0);
    list.AutomaticCanvasSize = Enum.AutomaticSize.Y;
    list.Parent = panel;
    const cardLayout = new Instance("UIListLayout");
    cardLayout.Padding = new UDim(0, 7);
    cardLayout.SortOrder = Enum.SortOrder.LayoutOrder;
    cardLayout.Parent = list;
    const cards: WardrobeCard[] = [];
    for (let index = 0; index < 3; index += 1) cards.push(createCard(list, index, onChoose));
    return {
        panel,
        eyebrow,
        slotButtons: slotParts.buttons,
        slotGrid: slotParts.grid,
        slotLayout: slotParts.layout,
        choiceTitle,
        list,
        cardLayout,
        cards,
        activeSlot: undefined,
    };
}

export function setWardrobeCompact(ui: WardrobeUI, compact: boolean, shortLandscape: boolean): void {
    if (shortLandscape) {
        ui.eyebrow.Visible = false;
        ui.choiceTitle.Position = UDim2.fromOffset(10, 5);
        ui.choiceTitle.Size = new UDim2(1, -20, 0, 23);
        ui.choiceTitle.TextSize = 17;
        ui.slotGrid.Position = UDim2.fromOffset(10, 32);
        ui.slotGrid.Size = new UDim2(1, -20, 0, 40);
        ui.slotLayout.CellSize = new UDim2(0.166, -4, 0, 36);
        ui.slotLayout.CellPadding = UDim2.fromOffset(3, 3);
        for (const slot of SLOT_ORDER) ui.slotButtons[slot].TextSize = 9;
        ui.list.Position = UDim2.fromOffset(10, 78);
        ui.list.Size = new UDim2(1, -20, 1, -86);
        ui.list.ScrollingDirection = Enum.ScrollingDirection.X;
        ui.list.AutomaticCanvasSize = Enum.AutomaticSize.X;
        ui.cardLayout.FillDirection = Enum.FillDirection.Horizontal;
        ui.cardLayout.Padding = new UDim(0, 7);
        for (const card of ui.cards) {
            card.button.Size = UDim2.fromOffset(164, 64);
            card.icon.Position = UDim2.fromOffset(5, 4);
            card.title.Position = UDim2.fromOffset(68, 5);
            card.title.Size = new UDim2(1, -74, 0, 25);
            card.title.TextSize = 14;
            card.detail.Position = UDim2.fromOffset(68, 32);
            card.detail.Size = new UDim2(1, -74, 0, 22);
            card.detail.TextSize = 9;
        }
        return;
    }
    ui.eyebrow.Visible = true;
    for (const slot of SLOT_ORDER) ui.slotButtons[slot].TextSize = 11;
    ui.list.ScrollingDirection = Enum.ScrollingDirection.Y;
    ui.list.AutomaticCanvasSize = Enum.AutomaticSize.Y;
    ui.cardLayout.FillDirection = Enum.FillDirection.Vertical;
    ui.cardLayout.Padding = new UDim(0, 7);
    if (compact) {
        ui.eyebrow.Position = UDim2.fromOffset(12, 4);
        ui.eyebrow.Size = new UDim2(1, -24, 0, 13);
        ui.eyebrow.TextSize = 9;
        ui.choiceTitle.Position = UDim2.fromOffset(12, 17);
        ui.choiceTitle.Size = new UDim2(1, -24, 0, 23);
        ui.choiceTitle.TextSize = 18;
        ui.slotGrid.Position = UDim2.fromOffset(10, 42);
        ui.slotGrid.Size = new UDim2(1, -20, 0, 76);
        ui.slotLayout.CellSize = new UDim2(0.333, -5, 0, 34);
        ui.slotLayout.CellPadding = UDim2.fromOffset(4, 5);
        ui.list.Position = UDim2.fromOffset(10, 124);
        ui.list.Size = new UDim2(1, -20, 1, -134);
        for (const card of ui.cards) {
            card.button.Size = new UDim2(1, -4, 0, 66);
            card.icon.Position = UDim2.fromOffset(7, 5);
            card.title.Position = UDim2.fromOffset(73, 7);
            card.title.Size = new UDim2(1, -82, 0, 25);
            card.title.TextSize = 15;
            card.detail.Position = UDim2.fromOffset(73, 34);
            card.detail.Size = new UDim2(1, -82, 0, 22);
            card.detail.TextSize = 10;
        }
        return;
    }
    ui.eyebrow.Position = UDim2.fromOffset(14, 9);
    ui.eyebrow.Size = new UDim2(1, -28, 0, 15);
    ui.eyebrow.TextSize = 10;
    ui.choiceTitle.Position = UDim2.fromOffset(14, 26);
    ui.choiceTitle.Size = new UDim2(1, -28, 0, 27);
    ui.choiceTitle.TextSize = 21;
    ui.slotGrid.Position = UDim2.fromOffset(12, 57);
    ui.slotGrid.Size = new UDim2(1, -24, 0, 80);
    ui.slotLayout.CellSize = new UDim2(0.333, -7, 0, 36);
    ui.slotLayout.CellPadding = UDim2.fromOffset(6, 6);
    ui.list.Position = UDim2.fromOffset(12, 146);
    ui.list.Size = new UDim2(1, -24, 1, -158);
    for (const card of ui.cards) {
        card.button.Size = new UDim2(1, -6, 0, 84);
        card.icon.Position = UDim2.fromOffset(12, 14);
        card.title.Position = UDim2.fromOffset(80, 11);
        card.title.Size = new UDim2(1, -92, 0, 28);
        card.title.TextSize = 18;
        card.detail.Position = UDim2.fromOffset(80, 43);
        card.detail.Size = new UDim2(1, -92, 0, 22);
        card.detail.TextSize = 11;
    }
}

function selectedName(state: GameSnapshot, slot: OutfitSlot): string | undefined {
    const id = state.look[slot];
    if (!id) return undefined;
    return state.choices[slot].find((piece) => piece.id === id)?.name;
}

function pieceDetail(piece: OutfitPiece): string {
    if (piece.absence) return "A considered little pause";
    const traits: string[] = [];
    if (piece.warmth > 0) traits.push(`WARMTH ${piece.warmth}`);
    if (piece.shade) traits.push("SUN SHADE");
    if (piece.waterproof) traits.push("RAIN READY");
    if (traits.size() === 0) traits.push("LIGHT LAYER");
    return traits.join("   ·   ");
}

export function renderWardrobe(ui: WardrobeUI, state: GameSnapshot, selectedSlot: OutfitSlot): void {
    if (ui.activeSlot !== selectedSlot) ui.list.CanvasPosition = Vector2.zero;
    ui.activeSlot = selectedSlot;
    ui.choiceTitle.Text = `Choose ${string.upper(selectedSlot)}`;
    for (const slot of SLOT_ORDER) {
        const button = ui.slotButtons[slot];
        const name = selectedName(state, slot);
        button.Text = `${string.upper(slot)}${name ? "  ✓" : ""}`;
        button.BackgroundColor3 = slot === selectedSlot ? palette.teal : name ? palette.seaGlass : palette.paper;
        button.TextColor3 = slot === selectedSlot ? palette.white : palette.ink;
    }
    const choices = state.choices[selectedSlot];
    for (let index = 0; index < ui.cards.size(); index += 1) {
        const card = ui.cards[index];
        const piece = choices[index];
        card.button.Visible = piece !== undefined;
        if (!piece) continue;
        const isSelected = state.look[selectedSlot] === piece.id;
        card.title.Text = piece.name;
        card.detail.Text = pieceDetail(piece);
        card.icon.BackgroundColor3 = isSelected ? palette.white : palette.paper;
        updateGarmentIcon(card.icon, piece, selectedSlot);
        const background = isSelected ? Color3.fromRGB(229, 239, 230) : palette.card;
        const tweenService = game.GetService("TweenService");
        tweenService.Create(card.button, new TweenInfo(0.14, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), { BackgroundColor3: background }).Play();
        card.stroke.Color = isSelected ? palette.teal : palette.line;
        card.stroke.Transparency = isSelected ? 0 : 0.18;
        card.stroke.Thickness = isSelected ? 2 : 1;
    }
}
