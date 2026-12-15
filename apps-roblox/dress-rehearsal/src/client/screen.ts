import { type GameSnapshot, type OutfitPiece, type OutfitSlot } from "../shared/game-rules";
import { createMannequinPreview, type MannequinPreview } from "./mannequin";
import { addCorner, addStroke, createButton, createFrame, createText, palette } from "./ui-kit";
import { createWardrobePanel, setWardrobeCompact, type WardrobeUI } from "./wardrobe";

export type ScreenUI = {
    wardrobe: WardrobeUI;
    mannequin: MannequinPreview;
    challengeTitle: TextLabel;
    brief: TextLabel;
    summary: TextLabel;
    result: TextLabel;
    stars: TextLabel;
    finish: TextButton;
};

type FooterUI = {
    panel: Frame;
    summary: TextLabel;
    result: TextLabel;
    stars: TextLabel;
    finish: TextButton;
    restart: TextButton;
    nextBrief: TextButton;
};

function createHeader(parent: Instance): { panel: Frame; title: TextLabel } {
    const panel = createFrame(parent, "EditorialMasthead", UDim2.fromOffset(12, 7), new UDim2(1, -24, 0, 70), palette.tealDeep);
    addCorner(panel, 18);
    createText(panel, "Collection", "DRESS REHEARSAL  ·  RIVIERA SUMMER", UDim2.fromOffset(18, 7), new UDim2(1, -36, 0, 15), 10, palette.gold, Enum.Font.GothamBold);
    const title = createText(panel, "ChallengeTitle", "Harbour Lunch", UDim2.fromOffset(17, 24), new UDim2(1, -34, 0, 36), 27, palette.white, Enum.Font.Bodoni);
    return { panel, title };
}

function createStage(parent: Instance): { stage: Frame; mannequin: MannequinPreview; brief: TextLabel } {
    const stage = createFrame(parent, "LookbookStage", new UDim2(), new UDim2(), palette.card);
    addCorner(stage, 20);
    addStroke(stage, palette.line, 1, 0.1);
    const mannequin = createMannequinPreview(stage);
    const plaque = createFrame(stage, "ClientBriefCard", new UDim2(0.08, 0, 0.855, 0), new UDim2(0.84, 0, 0.12, 0), palette.paper);
    addCorner(plaque, 12);
    addStroke(plaque, palette.line, 1, 0.12);
    const brief = createText(plaque, "ClientBrief", "Mireille Vasseur · Lunch on the quay and the sun does not forgive.", UDim2.fromOffset(12, 3), new UDim2(1, -24, 1, -6), 12, palette.ink, Enum.Font.GothamMedium);
    brief.TextXAlignment = Enum.TextXAlignment.Center;
    return { stage, mannequin, brief };
}

function createFooter(parent: Instance, onRestart: () => void, onNextBrief: () => void): FooterUI {
    const panel = createFrame(parent, "FittingActions", new UDim2(0, 12, 1, -130), new UDim2(1, -24, 0, 122), palette.card);
    addCorner(panel, 18);
    addStroke(panel, palette.line, 1, 0.08);
    const summary = createText(panel, "LiveScore", "0 / 6 PIECES  ·  0 / 2 BRIEF NOTES", UDim2.fromOffset(14, 5), new UDim2(1, -28, 0, 18), 10, palette.coral, Enum.Font.GothamBold);
    const result = createText(panel, "ResultStatus", "Choose pieces to style this look.", UDim2.fromOffset(14, 25), new UDim2(1, -28, 0, 18), 12, palette.muted, Enum.Font.GothamMedium, Enum.TextXAlignment.Center);
    const stars = createText(panel, "ScoreStars", "★  ★  ★", UDim2.fromOffset(12, 43), new UDim2(1, -24, 0, 28), 22, palette.gold, Enum.Font.Bodoni, Enum.TextXAlignment.Center);
    stars.Visible = false;
    stars.TextTransparency = 1;
    const finish = createButton(panel, "FinishLook", "FINISH LOOK", new UDim2(0, 10, 0, 77), new UDim2(0.49, -16, 0, 38), palette.teal, palette.white, 13);
    finish.Font = Enum.Font.GothamBold;
    const restart = createButton(panel, "StartOver", "RESET", new UDim2(0.5, 2, 0, 77), new UDim2(0.23, -10, 0, 38), palette.sand, palette.ink, 10);
    const nextBrief = createButton(panel, "NextBrief", "NEXT BRIEF", new UDim2(0.75, 1, 0, 77), new UDim2(0.25, -12, 0, 38), palette.coral, palette.white, 10);
    restart.Activated.Connect(onRestart);
    nextBrief.Activated.Connect(onNextBrief);
    return { panel, summary, result, stars, finish, restart, nextBrief };
}

function layoutFooter(footer: FooterUI, compact: boolean, shortLandscape: boolean): void {
    if (shortLandscape) {
        footer.panel.Position = new UDim2(0, 12, 1, -80);
        footer.panel.Size = new UDim2(1, -24, 0, 74);
        footer.summary.Position = UDim2.fromOffset(10, 1);
        footer.summary.Size = new UDim2(1, -20, 0, 12);
        footer.summary.TextSize = 9;
        footer.result.Position = UDim2.fromOffset(10, 14);
        footer.result.Size = new UDim2(0.47, -12, 0, 20);
        footer.result.TextSize = 9;
        footer.stars.Position = new UDim2(0.52, 0, 0, 12);
        footer.stars.Size = new UDim2(0.45, -8, 0, 22);
        footer.stars.TextSize = 16;
        footer.finish.Position = new UDim2(0, 10, 0, 39);
        footer.finish.Size = new UDim2(0.49, -16, 0, 32);
        footer.finish.TextSize = 11;
        footer.restart.Position = new UDim2(0.5, 2, 0, 39);
        footer.restart.Size = new UDim2(0.23, -10, 0, 32);
        footer.restart.TextSize = 9;
        footer.nextBrief.Position = new UDim2(0.75, 1, 0, 39);
        footer.nextBrief.Size = new UDim2(0.25, -12, 0, 32);
        footer.nextBrief.TextSize = 9;
        return;
    }
    const panelHeight = compact ? 104 : 122;
    const rowY = compact ? 65 : 77;
    const buttonHeight = compact ? 34 : 38;
    footer.panel.Position = new UDim2(0, 12, 1, -(panelHeight + 6));
    footer.panel.Size = new UDim2(1, -24, 0, panelHeight);
    footer.summary.Position = UDim2.fromOffset(compact ? 11 : 14, compact ? 3 : 5);
    footer.summary.Size = new UDim2(1, compact ? -22 : -28, 0, compact ? 15 : 18);
    footer.summary.TextSize = compact ? 9 : 10;
    footer.result.Position = UDim2.fromOffset(12, compact ? 18 : 25);
    footer.result.Size = new UDim2(1, -24, 0, compact ? 16 : 18);
    footer.result.TextSize = compact ? 10 : 12;
    footer.stars.Position = UDim2.fromOffset(12, compact ? 35 : 43);
    footer.stars.Size = new UDim2(1, -24, 0, compact ? 25 : 28);
    footer.stars.TextSize = compact ? 20 : 22;
    footer.finish.Position = new UDim2(0, 10, 0, rowY);
    footer.finish.Size = new UDim2(0.49, -16, 0, buttonHeight);
    footer.finish.TextSize = compact ? 12 : 13;
    footer.restart.Position = new UDim2(0.5, 2, 0, rowY);
    footer.restart.Size = new UDim2(0.23, -10, 0, buttonHeight);
    footer.restart.TextSize = compact ? 9 : 10;
    footer.nextBrief.Position = new UDim2(0.75, 1, 0, rowY);
    footer.nextBrief.Size = new UDim2(0.25, -12, 0, buttonHeight);
    footer.nextBrief.TextSize = compact ? 9 : 10;
}

function layoutScreen(
    root: Frame,
    body: Frame,
    stage: Frame,
    wardrobe: WardrobeUI,
    header: Frame,
    footer: FooterUI,
    brief: TextLabel,
): void {
    const width = root.AbsoluteSize.X;
    const height = root.AbsoluteSize.Y;
    const shortLandscape = height > 0 && height < 420 && width > height;
    const compact = height > 0 && height < 700;
    const headerHeight = compact ? 58 : 70;
    const bodyTop = compact ? 70 : 86;
    const bodyBottom = compact ? 118 : 148;
    brief.TextSize = shortLandscape ? 10 : 12;
    header.Visible = !shortLandscape;
    header.Position = new UDim2(0, 12, 0, compact ? 6 : 7);
    header.Size = new UDim2(1, -24, 0, headerHeight);
    body.Position = UDim2.fromOffset(12, shortLandscape ? 8 : bodyTop);
    body.Size = new UDim2(1, -24, 1, -((shortLandscape ? 8 : bodyTop) + (shortLandscape ? 82 : bodyBottom)));
    layoutFooter(footer, compact, shortLandscape);
    setWardrobeCompact(wardrobe, compact, shortLandscape);
    if (shortLandscape) {
        stage.Position = UDim2.fromScale(0, 0);
        stage.Size = new UDim2(0.405, -5, 1, 0);
        wardrobe.panel.Position = new UDim2(0.42, 3, 0, 0);
        wardrobe.panel.Size = new UDim2(0.58, -3, 1, 0);
        return;
    }
    if (width < 720 && height > width) {
        stage.Position = new UDim2(0, 0, 0, 0);
        stage.Size = new UDim2(1, 0, 0.48, -5);
        wardrobe.panel.Position = new UDim2(0, 0, 0.5, 0);
        wardrobe.panel.Size = new UDim2(1, 0, 0.5, 0);
        return;
    }
    stage.Position = new UDim2(0, 0, 0, 0);
    stage.Size = new UDim2(0.455, -7, 1, 0);
    wardrobe.panel.Position = new UDim2(0.47, 4, 0, 0);
    wardrobe.panel.Size = new UDim2(0.53, -4, 1, 0);
}

export function createScreen(
    playerGui: PlayerGui,
    onSelectSlot: (slot: OutfitSlot) => void,
    onChoose: (index: number) => void,
    onRestart: () => void,
    onNextBrief: () => void,
): ScreenUI {
    const bleedGui = new Instance("ScreenGui");
    bleedGui.Name = "DressRehearsalBleed";
    bleedGui.ResetOnSpawn = false;
    bleedGui.IgnoreGuiInset = true;
    bleedGui.ScreenInsets = Enum.ScreenInsets.None;
    bleedGui.SafeAreaCompatibility = Enum.SafeAreaCompatibility.None;
    bleedGui.DisplayOrder = 10;
    bleedGui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling;
    bleedGui.Parent = playerGui;
    const bleed = createFrame(bleedGui, "FullBleedPaper", new UDim2(), new UDim2(1, 0, 1, 0), palette.paper);
    createFrame(bleed, "FullBleedBinding", new UDim2(), new UDim2(0, 6, 1, 0), palette.coral, 0.1);

    const gui = new Instance("ScreenGui");
    gui.Name = "DressRehearsalUI";
    gui.ResetOnSpawn = false;
    gui.IgnoreGuiInset = true;
    gui.ScreenInsets = Enum.ScreenInsets.None;
    gui.SafeAreaCompatibility = Enum.SafeAreaCompatibility.None;
    gui.DisplayOrder = 20;
    gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling;
    gui.Parent = playerGui;
    const background = createFrame(gui, "PaperBackdrop", new UDim2(), new UDim2(1, 0, 1, 0), palette.paper, 1);
    const header = createHeader(background);
    const body = createFrame(background, "FittingWorkspace", UDim2.fromOffset(12, 86), new UDim2(1, -24, 1, -234), palette.paper, 1);
    const stageData = createStage(body);
    const wardrobe = createWardrobePanel(body, onSelectSlot, onChoose);
    const footer = createFooter(background, onRestart, onNextBrief);
    background.GetPropertyChangedSignal("AbsoluteSize").Connect(() => layoutScreen(background, body, stageData.stage, wardrobe, header.panel, footer, stageData.brief));
    task.defer(() => layoutScreen(background, body, stageData.stage, wardrobe, header.panel, footer, stageData.brief));
    return {
        wardrobe,
        mannequin: stageData.mannequin,
        challengeTitle: header.title,
        brief: stageData.brief,
        summary: footer.summary,
        result: footer.result,
        stars: footer.stars,
        finish: footer.finish,
    };
}

export function selectedPieces(snapshot: GameSnapshot): OutfitPiece[] {
    const pieces: OutfitPiece[] = [];
    for (const slot of snapshot.slots) {
        const pieceId = snapshot.look[slot];
        if (!pieceId) continue;
        const piece = snapshot.choices[slot].find((choice) => choice.id === pieceId);
        if (piece) pieces.push(piece);
    }
    return pieces;
}
