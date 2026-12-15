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
    slotButtons: Record<OutfitSlot, TextButton>;
    choiceTitle: TextLabel;
    cards: WardrobeCard[];
};

function createCard(parent: Instance, index: number, onChoose: (index: number) => void): WardrobeCard {
    const button = createButton(
        parent,
        `WardrobePiece${index + 1}`,
        "",
        new UDim2(0, 0, 0, 0),
        new UDim2(1, -6, 0, 76),
        palette.card,
        palette.ink,
    );
    button.Text = "";
    button.TextSize = 1;
    button.ClipsDescendants = true;
    const icon = createGarmentIcon(button, `PieceIllustration${index + 1}`);
    const title = createText(button, "PieceName", "", UDim2.fromOffset(80, 11), new UDim2(1, -92, 0, 25), 14, palette.ink, Enum.Font.GothamBold);
    const detail = createText(button, "PieceDetail", "", UDim2.fromOffset(80, 39), new UDim2(1, -92, 0, 23), 11, palette.muted, Enum.Font.GothamMedium);
    const stroke = addStroke(button, palette.line, 1, 0.15);
    button.Activated.Connect(() => onChoose(index));
    return { button, icon, title, detail, stroke };
}

function createSlotButtons(parent: Instance, onSelectSlot: (slot: OutfitSlot) => void): Record<OutfitSlot, TextButton> {
    const grid = createFrame(parent, "SlotGrid", UDim2.fromOffset(12, 53), new UDim2(1, -24, 0, 88), palette.card, 1);
    const layout = new Instance("UIGridLayout");
    layout.CellSize = new UDim2(0.333, -7, 0, 39);
    layout.CellPadding = UDim2.fromOffset(6, 7);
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
    return buttons;
}

export function createWardrobePanel(
    parent: Instance,
    onSelectSlot: (slot: OutfitSlot) => void,
    onChoose: (index: number) => void,
): WardrobeUI {
    const panel = createFrame(parent, "WardrobePanel", new UDim2(), new UDim2(), palette.card);
    addCorner(panel, 18);
    addStroke(panel, palette.line, 1, 0.05);
    createText(panel, "WardrobeEyebrow", "THE ATELIER  /  PIECES", UDim2.fromOffset(14, 10), new UDim2(1, -28, 0, 18), 10, palette.coral, Enum.Font.GothamBold);
    const choiceTitle = createText(panel, "WardrobeTitle", "Choose a top", UDim2.fromOffset(14, 27), new UDim2(1, -28, 0, 27), 19, palette.ink, Enum.Font.Bodoni);
    const slotButtons = createSlotButtons(panel, onSelectSlot);
    const prompt = createText(panel, "SelectionPrompt", "Tap a piece to dress the form", UDim2.fromOffset(14, 145), new UDim2(1, -28, 0, 22), 12, palette.muted, Enum.Font.GothamMedium);
    prompt.Name = "SelectionPrompt";
    const list = new Instance("ScrollingFrame");
    list.Name = "PieceList";
    list.Position = UDim2.fromOffset(12, 171);
    list.Size = new UDim2(1, -24, 1, -183);
    list.BackgroundTransparency = 1;
    list.BorderSizePixel = 0;
    list.ScrollBarThickness = 3;
    list.ScrollBarImageColor3 = palette.gold;
    list.CanvasSize = UDim2.fromOffset(0, 0);
    list.AutomaticCanvasSize = Enum.AutomaticSize.Y;
    list.Parent = panel;
    const cardLayout = new Instance("UIListLayout");
    cardLayout.Padding = new UDim(0, 7);
    cardLayout.SortOrder = Enum.SortOrder.LayoutOrder;
    cardLayout.Parent = list;
    const cards: WardrobeCard[] = [];
    for (let index = 0; index < 3; index += 1) cards.push(createCard(list, index, onChoose));
    return { panel, slotButtons, choiceTitle, cards };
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
    ui.choiceTitle.Text = `Choose ${selectedSlot}`;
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
        card.button.BackgroundColor3 = isSelected ? Color3.fromRGB(229, 239, 230) : palette.card;
        card.stroke.Color = isSelected ? palette.teal : palette.line;
        card.stroke.Transparency = isSelected ? 0 : 0.18;
        card.stroke.Thickness = isSelected ? 2 : 1;
    }
}
