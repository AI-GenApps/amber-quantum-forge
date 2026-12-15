import {
    SLOT_ORDER,
    type GameSnapshot,
    type OutfitPiece,
    type OutfitSlot,
} from "../shared/game-rules";

type ClientRequest =
    | { action: "get" | "submit" | "restart" }
    | { action: "choose"; slot: OutfitSlot; pieceId: string };
type ServerResponse = { ok: boolean; state: GameSnapshot; error: string | undefined };

const players = game.GetService("Players");
const replicatedStorage = game.GetService("ReplicatedStorage");
const player = players.LocalPlayer;
const playerGui = player.WaitForChild("PlayerGui") as PlayerGui;
const remote = replicatedStorage.WaitForChild("DressRehearsalRequest") as RemoteFunction;
let currentState: GameSnapshot | undefined;
let selectedSlot: OutfitSlot = "top";
let noticeText = "Choose one piece in each slot, then finish the look.";

const colors = {
    ink: Color3.fromRGB(36, 57, 61),
    paper: Color3.fromRGB(247, 239, 224),
    card: Color3.fromRGB(255, 251, 242),
    sky: Color3.fromRGB(66, 118, 145),
    coral: Color3.fromRGB(186, 99, 76),
    muted: Color3.fromRGB(101, 113, 108),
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
    corner.CornerRadius = new UDim(0, 14);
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
gui.Name = "DressRehearsalUI";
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
header.Name = "ChallengeHeader";
header.Position = UDim2.fromOffset(16, 14);
header.Size = new UDim2(1, -32, 0, 102);
header.BackgroundColor3 = colors.card;
header.Parent = background;
const headerCorner = new Instance("UICorner");
headerCorner.CornerRadius = new UDim(0, 18);
headerCorner.Parent = header;
makeLabel(header, "GameTitle", "DRESS REHEARSAL  ·  RIVIERA SUMMER", UDim2.fromOffset(14, 7), new UDim2(1, -28, 0, 21), 14);
makeLabel(header, "ChallengeTitle", "Harbour Lunch", UDim2.fromOffset(14, 29), new UDim2(1, -28, 0, 32), 25);
makeLabel(header, "Brief", "Mireille: keep it airy and shaded for lunch on the quay.", UDim2.fromOffset(14, 64), new UDim2(1, -28, 0, 32), 14);

const board = new Instance("ScrollingFrame");
board.Name = "FlatLayBoard";
board.Position = UDim2.fromOffset(16, 126);
board.Size = new UDim2(1, -32, 1, -212);
board.BackgroundColor3 = colors.card;
board.BorderSizePixel = 0;
board.ScrollBarThickness = 7;
board.CanvasSize = UDim2.fromOffset(0, 570);
board.Parent = background;
const boardCorner = new Instance("UICorner");
boardCorner.CornerRadius = new UDim(0, 18);
boardCorner.Parent = board;

const metricsLabel = makeLabel(board, "Metrics", "WARMTH 0 / 2     SHADE NEEDED", UDim2.fromOffset(12, 8), new UDim2(1, -24, 0, 31), 15);
metricsLabel.Font = Enum.Font.GothamBold;
metricsLabel.TextColor3 = colors.coral;

const slotsFrame = new Instance("Frame");
slotsFrame.Name = "SixFlatLaySlots";
slotsFrame.Position = UDim2.fromOffset(10, 46);
slotsFrame.Size = new UDim2(1, -20, 0, 238);
slotsFrame.BackgroundTransparency = 1;
slotsFrame.Parent = board;
const slotGrid = new Instance("UIGridLayout");
slotGrid.CellSize = new UDim2(0.49, 0, 0, 73);
slotGrid.CellPadding = new UDim2(0.02, 0, 0, 8);
slotGrid.SortOrder = Enum.SortOrder.LayoutOrder;
slotGrid.Parent = slotsFrame;

const slotButtons = {} as Record<OutfitSlot, TextButton>;
let slotIndex = 0;
for (const slot of SLOT_ORDER) {
    const button = makeButton(slotsFrame, slot, `${string.upper(slot)}\nChoose a piece`, new UDim2(), colors.paper, 14);
    button.LayoutOrder = slotIndex;
    slotButtons[slot] = button;
    slotIndex += 1;
    button.Activated.Connect(() => {
        selectedSlot = slot;
        render();
    });
}

const choiceTitle = makeLabel(board, "ChoiceTitle", "Choose a top", UDim2.fromOffset(12, 294), new UDim2(1, -24, 0, 28), 15);
choiceTitle.Font = Enum.Font.GothamBold;
const choicesFrame = new Instance("Frame");
choicesFrame.Name = "PieceChoices";
choicesFrame.Position = UDim2.fromOffset(10, 326);
choicesFrame.Size = new UDim2(1, -20, 0, 154);
choicesFrame.BackgroundTransparency = 1;
choicesFrame.Parent = board;
const choiceList = new Instance("UIListLayout");
choiceList.Padding = new UDim(0, 6);
choiceList.SortOrder = Enum.SortOrder.LayoutOrder;
choiceList.Parent = choicesFrame;

const optionButtons: TextButton[] = [];
for (let index = 0; index < 3; index += 1) {
    const button = makeButton(choicesFrame, `PieceChoice${index + 1}`, "", new UDim2(1, 0, 0, 46), colors.paper, 14);
    button.LayoutOrder = index;
    button.Visible = false;
    optionButtons.push(button);
    button.Activated.Connect(() => {
        const piece = currentState?.choices[selectedSlot][index];
        if (piece) send({ action: "choose", slot: selectedSlot, pieceId: piece.id });
    });
}

const resultLabel = makeLabel(board, "Result", noticeText, UDim2.fromOffset(12, 490), new UDim2(1, -24, 0, 56), 14);

const actions = new Instance("Frame");
actions.Name = "Actions";
actions.Position = new UDim2(0, 16, 1, -74);
actions.Size = new UDim2(1, -32, 0, 58);
actions.BackgroundTransparency = 1;
actions.Parent = background;
const submitButton = makeButton(actions, "FinishLook", "Finish Look", new UDim2(0.63, -6, 1, 0), colors.sky, 17);
submitButton.TextColor3 = Color3.fromRGB(255, 255, 255);
const restartButton = makeButton(actions, "Restart", "Restart", new UDim2(0.37, -6, 1, 0), Color3.fromRGB(230, 216, 192), 15);
restartButton.Position = new UDim2(0.63, 6, 0, 0);

function send(request: ClientRequest): void {
    const [ok, value] = pcall(() => remote.InvokeServer(request));
    if (!ok) {
        noticeText = "The stylist desk could not reach the server. Tap to retry.";
        render();
        return;
    }
    const response = parseResponse(value);
    if (!response) {
        noticeText = "The server returned an unreadable look. Try again.";
        render();
        return;
    }
    currentState = response.state;
    if (!response.ok) noticeText = `Could not apply that action: ${response.error ?? "unknown error"}.`;
    else if (request.action === "choose") noticeText = "Piece placed in its matching slot.";
    else if (request.action === "restart") noticeText = "Fresh brief, fresh look. Style Mireille again.";
    else if (request.action === "submit") noticeText = "Mireille's Harbour Lunch result is ready.";
    render();
}

function selectedName(slot: OutfitSlot, pieceId: string | undefined): string {
    if (!pieceId || !currentState) return "Choose a piece";
    return currentState.choices[slot].find((piece) => piece.id === pieceId)?.name ?? "Choose a piece";
}

function render(): void {
    if (!currentState) return;
    for (const slot of SLOT_ORDER) {
        const button = slotButtons[slot];
        button.Text = `${string.upper(slot)}\n${selectedName(slot, currentState.look[slot])}`;
        button.BackgroundColor3 = selectedSlot === slot ? colors.sky : colors.paper;
        button.TextColor3 = selectedSlot === slot ? Color3.fromRGB(255, 255, 255) : colors.ink;
    }
    choiceTitle.Text = `Choose ${selectedSlot} · tap a piece`;
    const choices: OutfitPiece[] = currentState.choices[selectedSlot];
    optionButtons.forEach((button, index) => {
        const piece = choices[index];
        button.Visible = piece !== undefined;
        if (!piece) return;
        button.Text = `${piece.name}  ·  warmth ${piece.warmth}${piece.shade ? "  ·  shade" : ""}`;
        const isSelected = currentState?.look[selectedSlot] === piece.id;
        button.BackgroundColor3 = isSelected ? colors.sky : colors.paper;
        button.TextColor3 = isSelected ? Color3.fromRGB(255, 255, 255) : colors.ink;
    });
    const metrics = currentState.metrics;
    metricsLabel.Text = `WARMTH ${metrics.warmth} / 2     ${metrics.hasShade ? "SHADE READY" : "SHADE NEEDED"}`;
    if (currentState.result) {
        resultLabel.Text = `${currentState.result.stars} / 3 stars  ·  ${metrics.rulesMet}/2 rules  ·  harmony ${metrics.harmony}  ·  ${metrics.filled}/6 pieces. ${noticeText}`;
    } else if (!metrics.complete) {
        resultLabel.Text = `Choose one piece in each flat-lay slot. ${noticeText}`;
    } else {
        resultLabel.Text = `Look ready. Finish to see the stars. ${noticeText}`;
    }
}

submitButton.Activated.Connect(() => send({ action: "submit" }));
restartButton.Activated.Connect(() => {
    selectedSlot = "top";
    send({ action: "restart" });
});
send({ action: "get" });
