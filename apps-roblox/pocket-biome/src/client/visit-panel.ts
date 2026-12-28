import type { GardenListing } from "../shared/social";

const colors = {
    ink: Color3.fromRGB(66, 55, 43),
    paper: Color3.fromRGB(250, 244, 221),
    border: Color3.fromRGB(190, 170, 131),
    leaf: Color3.fromRGB(88, 126, 73),
    gold: Color3.fromRGB(212, 157, 66),
    muted: Color3.fromRGB(124, 111, 86),
};

type VisitCard = {
    frame: Frame;
    owner: TextLabel;
    summary: TextLabel;
    visit: TextButton;
    vote: TextButton;
    garden: GardenListing | undefined;
};

export type VisitPanel = {
    panel: Frame;
    list: ScrollingFrame;
    empty: TextLabel;
    cards: VisitCard[];
    close: TextButton;
};

function corner(parent: Instance, radius: number): void {
    const value = new Instance("UICorner");
    value.CornerRadius = new UDim(0, radius);
    value.Parent = parent;
}

function stroke(parent: Instance, color: Color3): void {
    const value = new Instance("UIStroke");
    value.Color = color;
    value.Transparency = 0.14;
    value.Thickness = 1.2;
    value.Parent = parent;
}

function button(parent: Instance, name: string, text: string, color: Color3, textColor: Color3): TextButton {
    const value = new Instance("TextButton");
    value.Name = name;
    value.Text = text;
    value.Font = Enum.Font.GothamBold;
    value.TextSize = 14;
    value.TextWrapped = true;
    value.TextColor3 = textColor;
    value.BackgroundColor3 = color;
    value.AutoButtonColor = true;
    value.Selectable = true;
    corner(value, 11);
    stroke(value, Color3.fromRGB(255, 250, 229));
    value.Parent = parent;
    return value;
}

function label(parent: Instance, name: string, size: UDim2, textSize: number, color: Color3): TextLabel {
    const value = new Instance("TextLabel");
    value.Name = name;
    value.Size = size;
    value.BackgroundTransparency = 1;
    value.Font = Enum.Font.GothamMedium;
    value.TextSize = textSize;
    value.TextColor3 = color;
    value.TextWrapped = true;
    value.TextXAlignment = Enum.TextXAlignment.Left;
    value.TextYAlignment = Enum.TextYAlignment.Center;
    value.Parent = parent;
    return value;
}

function createCard(
    parent: Instance,
    index: number,
    onVisit: (ownerUserId: number) => void,
    onVote: (ownerUserId: number) => void,
): VisitCard {
    const frame = new Instance("Frame");
    frame.Name = `GardenCard${index + 1}`;
    frame.Size = new UDim2(1, -8, 0, 72);
    frame.BackgroundColor3 = Color3.fromRGB(244, 236, 210);
    frame.Visible = false;
    frame.LayoutOrder = index;
    frame.ZIndex = 32;
    frame.Parent = parent;
    corner(frame, 12);
    stroke(frame, colors.border);
    const owner = label(frame, "Owner", new UDim2(1, -166, 0, 22), 14, colors.ink);
    owner.Position = UDim2.fromOffset(10, 6);
    owner.Font = Enum.Font.GothamBold;
    owner.ZIndex = 33;
    const summary = label(frame, "GardenSummary", new UDim2(1, -166, 0, 22), 14, colors.muted);
    summary.Position = UDim2.fromOffset(10, 39);
    summary.ZIndex = 33;
    const visit = button(frame, "Visit", "VISIT", Color3.fromRGB(225, 216, 187), colors.ink);
    visit.Position = new UDim2(1, -156, 0, 14);
    visit.Size = UDim2.fromOffset(70, 44);
    visit.ZIndex = 33;
    const vote = button(frame, "Vote", "BLOOM ♥", colors.leaf, colors.paper);
    vote.Position = new UDim2(1, -78, 0, 14);
    vote.Size = UDim2.fromOffset(70, 44);
    vote.ZIndex = 33;
    const card: VisitCard = { frame, owner, summary, visit, vote, garden: undefined };
    visit.Activated.Connect(() => {
        if (card.garden) onVisit(card.garden.ownerUserId);
    });
    vote.Activated.Connect(() => {
        if (card.garden) onVote(card.garden.ownerUserId);
    });
    return card;
}

export function createVisitPanel(
    playerGui: PlayerGui,
    onVisit: (ownerUserId: number) => void,
    onVote: (ownerUserId: number) => void,
    onClose: () => void,
): VisitPanel {
    const gui = new Instance("ScreenGui");
    gui.Name = "PocketBiomeVisitUI";
    gui.ResetOnSpawn = false;
    gui.IgnoreGuiInset = true;
    gui.DisplayOrder = 30;
    gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling;
    gui.Parent = playerGui;
    const panel = new Instance("Frame");
    panel.Name = "GardenVisits";
    panel.Position = UDim2.fromOffset(12, 178);
    panel.Size = new UDim2(1, -24, 1, -188);
    panel.BackgroundColor3 = colors.paper;
    panel.Visible = false;
    panel.ZIndex = 30;
    panel.Parent = gui;
    corner(panel, 18);
    stroke(panel, colors.border);
    const title = label(panel, "VisitTitle", new UDim2(1, -124, 0, 26), 20, colors.ink);
    title.Position = UDim2.fromOffset(12, 6);
    title.Text = "Visit a garden";
    title.Font = Enum.Font.GothamBold;
    title.ZIndex = 31;
    const subtitle = label(panel, "VisitSubtitle", new UDim2(1, -24, 0, 18), 14, colors.muted);
    subtitle.Position = UDim2.fromOffset(12, 31);
    subtitle.Text = "Look around, then leave one bloom for a neighbor.";
    subtitle.ZIndex = 31;
    const close = button(panel, "CloseVisits", "CLOSE", Color3.fromRGB(225, 216, 187), colors.ink);
    close.Position = new UDim2(1, -92, 0, 6);
    close.Size = UDim2.fromOffset(80, 44);
    close.ZIndex = 32;
    close.Activated.Connect(onClose);
    const list = new Instance("ScrollingFrame");
    list.Name = "GardenList";
    list.Position = UDim2.fromOffset(10, 54);
    list.Size = new UDim2(1, -20, 1, -64);
    list.BackgroundTransparency = 1;
    list.BorderSizePixel = 0;
    list.ScrollBarThickness = 4;
    list.ScrollBarImageColor3 = colors.gold;
    list.ScrollingDirection = Enum.ScrollingDirection.Y;
    list.CanvasSize = UDim2.fromOffset(0, 0);
    list.AutomaticCanvasSize = Enum.AutomaticSize.Y;
    list.Active = true;
    list.ZIndex = 31;
    list.Parent = panel;
    const layout = new Instance("UIListLayout");
    layout.Padding = new UDim(0, 6);
    layout.SortOrder = Enum.SortOrder.LayoutOrder;
    layout.Parent = list;
    const empty = label(list, "VisitEmpty", new UDim2(1, -16, 0, 48), 14, colors.muted);
    empty.Text = "Other gardens will appear here when players join this server.";
    empty.TextXAlignment = Enum.TextXAlignment.Center;
    empty.ZIndex = 32;
    const cards: VisitCard[] = [];
    for (let index = 0; index < 50; index += 1) cards.push(createCard(list, index, onVisit, onVote));
    const workspace = game.GetService("Workspace");
    const update = (): void => {
        const viewport = workspace.CurrentCamera?.ViewportSize;
        if (!viewport) return;
        const narrow = viewport.X < 390;
        panel.Position = UDim2.fromOffset(narrow ? 8 : 12, 178);
        panel.Size = new UDim2(1, narrow ? -16 : -24, 1, -188);
        list.Size = new UDim2(1, -20, 1, -64);
    };
    update();
    workspace.GetPropertyChangedSignal("CurrentCamera").Connect(update);
    return { panel, list, empty, cards, close };
}

function gardenDetails(garden: GardenListing): string {
    let growing = 0;
    let ready = 0;
    for (const pot of garden.pots) {
        if (pot.state === "growing") growing += 1;
        else if (pot.state === "ready") ready += 1;
    }
    return `${ready} ready · ${growing} growing · ${garden.votes} blooms`;
}

export function renderVisitPanel(ui: VisitPanel, gardens: readonly GardenListing[], localUserId: number): void {
    const count = math.min(gardens.size(), ui.cards.size());
    ui.empty.Visible = count === 0;
    for (let index = 0; index < ui.cards.size(); index += 1) {
        const card = ui.cards[index];
        const garden = gardens[index];
        card.frame.Visible = garden !== undefined;
        card.garden = garden;
        if (!garden) continue;
        card.owner.Text = `${garden.ownerName}'s garden`;
        card.summary.Text = gardenDetails(garden);
        card.frame.LayoutOrder = index + 1;
        const isOwnGarden = garden.ownerUserId === localUserId;
        card.vote.Text = isOwnGarden ? "YOUR PLOT" : garden.votedByViewer ? "VOTED ✓" : "BLOOM ♥";
        card.vote.Active = !isOwnGarden && garden.votedByViewer !== true;
        card.vote.AutoButtonColor = card.vote.Active;
        card.vote.BackgroundColor3 = card.vote.Active ? colors.leaf : Color3.fromRGB(225, 216, 187);
        card.vote.TextColor3 = card.vote.Active ? colors.paper : colors.ink;
    }
}
