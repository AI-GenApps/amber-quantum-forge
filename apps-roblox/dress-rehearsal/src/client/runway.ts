import { PIECES, type OutfitPiece } from "../shared/game-rules";
import type { RunwayEntry } from "../shared/runway";
import { createMannequinPreview, renderMannequin, type MannequinPreview } from "./mannequin";
import { addCorner, addStroke, createButton, createFrame, createText, palette } from "./ui-kit";

type RunwayCard = {
    frame: Frame;
    owner: TextLabel;
    pieces: TextLabel;
    score: TextLabel;
    preview: TextButton;
    vote: TextButton;
    entry: RunwayEntry | undefined;
};

export type RunwayUI = {
    panel: Frame;
    list: ScrollingFrame;
    empty: TextLabel;
    cards: RunwayCard[];
    close: TextButton;
    previewStage: Frame;
    preview: MannequinPreview;
};

function createCard(
    parent: Instance,
    index: number,
    onVote: (ownerUserId: number, lookId: number) => void,
    preview: MannequinPreview,
    caption: TextLabel,
): RunwayCard {
    const frame = createFrame(parent, `RunwayLook${index + 1}`, UDim2.fromOffset(0, 0), new UDim2(1, -6, 0, 144), palette.paper);
    frame.ZIndex = 32;
    frame.Visible = false;
    addCorner(frame, 12);
    addStroke(frame, palette.line, 1, 0.15);
    const owner = createText(frame, "RunwayOwner", "", UDim2.fromOffset(10, 5), new UDim2(0.64, -12, 0, 24), 14, palette.ink, Enum.Font.GothamBold);
    const score = createText(frame, "RunwayScore", "", new UDim2(0.65, 0, 0, 5), new UDim2(0.33, -10, 0, 24), 14, palette.gold, Enum.Font.GothamBold, Enum.TextXAlignment.Right);
    const pieces = createText(frame, "RunwayPieces", "", UDim2.fromOffset(10, 32), new UDim2(1, -190, 0, 104), 14, palette.muted);
    const previewButton = createButton(frame, "RunwayPreview", "VIEW", new UDim2(1, -180, 0, 40), UDim2.fromOffset(78, 44), palette.sand, palette.ink, 14);
    const vote = createButton(frame, "RunwayVote", "VOTE ♥", new UDim2(1, -94, 0, 40), UDim2.fromOffset(82, 44), palette.teal, palette.white, 14);
    owner.ZIndex = 33;
    score.ZIndex = 33;
    pieces.ZIndex = 33;
    previewButton.ZIndex = 33;
    vote.ZIndex = 33;
    const card: RunwayCard = { frame, owner, pieces, score, preview: previewButton, vote, entry: undefined };
    previewButton.Activated.Connect(() => {
        const entry = card.entry;
        if (!entry) return;
        const garments: OutfitPiece[] = [];
        for (const id of entry.pieceIds) {
            const piece = PIECES.find((item) => item.id === id);
            if (piece) garments.push(piece);
        }
        renderMannequin(preview, garments);
        caption.Text = `${entry.ownerName} · ${entry.briefTitle}`;
    });
    vote.Activated.Connect(() => {
        const entry = card.entry;
        if (entry) onVote(entry.ownerUserId, entry.lookId);
    });
    return card;
}

function layoutRunway(ui: RunwayUI): void {
    const width = ui.panel.AbsoluteSize.X;
    const height = ui.panel.AbsoluteSize.Y;
    if (width === 0 || height === 0) return;
    if (width > height * 1.1) {
        ui.previewStage.Position = new UDim2(0, 12, 0, 66);
        ui.previewStage.Size = new UDim2(0.32, -12, 1, -78);
        ui.list.Position = new UDim2(0.34, 0, 0, 66);
        ui.list.Size = new UDim2(0.66, -24, 1, -78);
        return;
    }
    ui.previewStage.Position = new UDim2(0.05, 0, 0, 66);
    ui.previewStage.Size = new UDim2(0.9, 0, 0.34, 0);
    ui.list.Position = new UDim2(0, 12, 0.43, 0);
    ui.list.Size = new UDim2(1, -24, 0.57, -12);
}

export function createRunwayPanel(
    parent: Instance,
    onVote: (ownerUserId: number, lookId: number) => void,
    onClose: () => void,
): RunwayUI {
    const panel = createFrame(parent, "CommunityRunway", new UDim2(0.04, 0, 0.14, 0), new UDim2(0.92, 0, 0.72, 0), palette.card);
    panel.Visible = false;
    panel.ZIndex = 30;
    addCorner(panel, 20);
    addStroke(panel, palette.line, 1, 0);
    const title = createText(panel, "RunwayTitle", "Community Runway", UDim2.fromOffset(16, 8), new UDim2(1, -148, 0, 27), 22, palette.ink, Enum.Font.Bodoni);
    title.ZIndex = 31;
    const subtitle = createText(panel, "RunwaySubtitle", "Choose a look to see its full mannequin preview, then vote.", UDim2.fromOffset(17, 36), new UDim2(1, -34, 0, 22), 14, palette.muted);
    subtitle.ZIndex = 31;
    const close = createButton(panel, "CloseRunway", "CLOSE", new UDim2(1, -98, 0, 10), UDim2.fromOffset(82, 44), palette.sand, palette.ink, 14);
    close.ZIndex = 31;
    close.Activated.Connect(onClose);
    const previewStage = createFrame(panel, "RunwayPreviewStage", new UDim2(0, 12, 0, 66), new UDim2(0.32, -12, 1, -78), palette.paper);
    previewStage.ZIndex = 31;
    addCorner(previewStage, 14);
    addStroke(previewStage, palette.line, 1, 0.1);
    const caption = createText(previewStage, "RunwayPreviewCaption", "Tap VIEW on a look", UDim2.fromOffset(8, 4), new UDim2(1, -16, 0, 22), 14, palette.tealDeep, Enum.Font.GothamBold, Enum.TextXAlignment.Center);
    caption.ZIndex = 34;
    const preview = createMannequinPreview(previewStage);
    preview.viewport.ZIndex = 33;
    const backing = previewStage.FindFirstChild("AtelierBackdrop") as Frame | undefined;
    if (backing) backing.ZIndex = 32;
    previewStage.ClipsDescendants = true;
    const list = new Instance("ScrollingFrame");
    list.Name = "RunwayList";
    list.Position = new UDim2(0.34, 0, 0, 66);
    list.Size = new UDim2(0.66, -24, 1, -78);
    list.BackgroundTransparency = 1;
    list.BorderSizePixel = 0;
    list.ScrollBarThickness = 4;
    list.ScrollBarImageColor3 = palette.gold;
    list.Active = true;
    list.CanvasSize = UDim2.fromOffset(0, 0);
    list.AutomaticCanvasSize = Enum.AutomaticSize.Y;
    list.ZIndex = 31;
    list.Parent = panel;
    const layout = new Instance("UIListLayout");
    layout.Padding = new UDim(0, 7);
    layout.SortOrder = Enum.SortOrder.LayoutOrder;
    layout.Parent = list;
    const empty = createText(list, "RunwayEmpty", "No looks yet. Finish your first outfit to open the show.", UDim2.fromOffset(8, 4), new UDim2(1, -16, 0, 48), 14, palette.muted, Enum.Font.GothamMedium, Enum.TextXAlignment.Center);
    empty.ZIndex = 32;
    const cards: RunwayCard[] = [];
    for (let index = 0; index < 50; index += 1) cards.push(createCard(list, index, onVote, preview, caption));
    const ui: RunwayUI = { panel, list, empty, cards, close, previewStage, preview };
    panel.GetPropertyChangedSignal("AbsoluteSize").Connect(() => layoutRunway(ui));
    task.defer(() => layoutRunway(ui));
    return ui;
}

export function renderRunway(ui: RunwayUI, entries: readonly RunwayEntry[], localUserId: number): void {
    const count = math.min(entries.size(), ui.cards.size());
    ui.empty.Visible = count === 0;
    for (let index = 0; index < ui.cards.size(); index += 1) {
        const card = ui.cards[index];
        const entry = entries[index];
        if (!card) continue;
        card.frame.Visible = entry !== undefined && index < count;
        card.entry = entry;
        if (!entry) continue;
        card.frame.LayoutOrder = index;
        card.owner.Text = `${entry.ownerName} · ${entry.briefTitle}`;
        const previewNameParts: string[] = [];
        for (let index = 0; index < math.min(3, entry.pieceNames.size()); index += 1) {
            const name = entry.pieceNames[index];
            if (name) previewNameParts.push(name);
        }
        const previewNames = previewNameParts.join("  ·  ");
        card.pieces.Text = `${previewNames}\n+${math.max(0, entry.pieceNames.size() - 3)} pieces · HARMONY ${entry.harmony}`;
        card.score.Text = `${entry.stars} ★  ·  ${entry.votes} ♥`;
        const isOwner = entry.ownerUserId === localUserId;
        card.vote.Text = isOwner ? "YOUR LOOK" : entry.voted ? "VOTED ✓" : "VOTE ♥";
        card.vote.BackgroundColor3 = entry.voted || isOwner ? palette.sand : palette.teal;
        card.vote.TextColor3 = entry.voted || isOwner ? palette.ink : palette.white;
        card.vote.Active = !entry.voted && !isOwner;
        card.vote.AutoButtonColor = !entry.voted && !isOwner;
    }
}
