import { type GameSnapshot, type OutfitPiece, type OutfitSlot } from "../shared/game-rules";
import { createMannequinPreview, type MannequinPreview } from "./mannequin";
import { createRunwayPanel, type RunwayUI } from "./runway";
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
    runwayButton: TextButton;
    runway: RunwayUI;
};

type FooterUI = {
    panel: Frame;
    summary: TextLabel;
    result: TextLabel;
    stars: TextLabel;
    finish: TextButton;
    restart: TextButton;
    nextBrief: TextButton;
    runwayButton: TextButton;
};

function configureProgressionLauncher(playerGui: PlayerGui, visible: boolean): void {
    const progressionGui = playerGui.FindFirstChild("ProgressionGui");
    const launcher = progressionGui?.FindFirstChild("ProgressionLauncher");
    if (!launcher || !launcher.IsA("TextButton")) return;
    launcher.AnchorPoint = new Vector2(1, 0);
    launcher.Position = new UDim2(1, -12, 0, 0);
    launcher.Size = UDim2.fromOffset(120, 46);
    launcher.Visible = visible;
}

function createHeader(parent: Instance): { panel: Frame; title: TextLabel } {
    const panel = createFrame(parent, "EditorialMasthead", UDim2.fromOffset(12, 7), new UDim2(1, -24, 0, 70), palette.tealDeep);
    addCorner(panel, 18);
    createText(panel, "Collection", "DRESS REHEARSAL  ·  RIVIERA SUMMER", UDim2.fromOffset(18, 7), new UDim2(1, -36, 0, 17), 14, palette.gold, Enum.Font.GothamBold);
    const title = createText(panel, "ChallengeTitle", "Harbour Lunch", UDim2.fromOffset(17, 24), new UDim2(1, -34, 0, 36), 27, palette.white, Enum.Font.Bodoni);
    return { panel, title };
}

function createStage(parent: Instance): { stage: Frame; mannequin: MannequinPreview; brief: TextLabel } {
    const stage = createFrame(parent, "LookbookStage", new UDim2(), new UDim2(), palette.card);
    addCorner(stage, 20);
    addStroke(stage, palette.line, 1, 0.1);
    const mannequin = createMannequinPreview(stage);
    const plaque = createFrame(stage, "ClientBriefCard", new UDim2(0.06, 0, 0.79, 0), new UDim2(0.88, 0, 0.18, 0), palette.paper);
    addCorner(plaque, 12);
    addStroke(plaque, palette.line, 1, 0.12);
    const brief = createText(plaque, "ClientBrief", "Mireille Vasseur · Lunch on the quay and the sun does not forgive.", UDim2.fromOffset(12, 3), new UDim2(1, -24, 1, -6), 14, palette.ink, Enum.Font.GothamMedium);
    brief.TextXAlignment = Enum.TextXAlignment.Center;
    return { stage, mannequin, brief };
}

function createFooter(parent: Instance, onRestart: () => void, onNextBrief: () => void, onOpenRunway: () => void): FooterUI {
    const panel = createFrame(parent, "FittingActions", new UDim2(0, 12, 1, -136), new UDim2(1, -24, 0, 130), palette.card);
    addCorner(panel, 18);
    addStroke(panel, palette.line, 1, 0.08);
    const summary = createText(panel, "LiveScore", "0 / 6 PIECES  ·  0 / 2 BRIEF NOTES", UDim2.fromOffset(14, 4), new UDim2(1, -28, 0, 22), 14, palette.coral, Enum.Font.GothamBold);
    const result = createText(panel, "ResultStatus", "Choose pieces to style this look.", UDim2.fromOffset(14, 27), new UDim2(1, -28, 0, 22), 14, palette.muted, Enum.Font.GothamMedium, Enum.TextXAlignment.Center);
    const stars = createText(panel, "ScoreStars", "★  ★  ★", UDim2.fromOffset(12, 48), new UDim2(1, -24, 0, 26), 22, palette.gold, Enum.Font.Bodoni, Enum.TextXAlignment.Center);
    stars.Visible = false;
    stars.TextTransparency = 1;
    const finish = createButton(panel, "FinishLook", "FINISH", new UDim2(0, 10, 0, 80), new UDim2(0.30, -12, 0, 44), palette.teal, palette.white, 14);
    finish.Font = Enum.Font.GothamBold;
    const runwayButton = createButton(panel, "SharedRunwayButton", "RUNWAY", new UDim2(0.31, 0, 0, 80), new UDim2(0.28, -8, 0, 44), palette.coral, palette.white, 14);
    const restart = createButton(panel, "StartOver", "RESET", new UDim2(0.60, 0, 0, 80), new UDim2(0.18, -8, 0, 44), palette.sand, palette.ink, 14);
    const nextBrief = createButton(panel, "NextBrief", "NEXT", new UDim2(0.78, 0, 0, 80), new UDim2(0.22, -12, 0, 44), palette.coral, palette.white, 14);
    restart.Activated.Connect(onRestart);
    nextBrief.Activated.Connect(onNextBrief);
    runwayButton.Activated.Connect(onOpenRunway);
    return { panel, summary, result, stars, finish, restart, nextBrief, runwayButton };
}

function layoutFooter(footer: FooterUI, compact: boolean, shortLandscape: boolean): void {
    if (shortLandscape) {
        footer.panel.Position = new UDim2(0, 12, 1, -106);
        footer.panel.Size = new UDim2(1, -24, 0, 100);
        footer.summary.Position = UDim2.fromOffset(10, 2);
        footer.summary.Size = new UDim2(1, -20, 0, 20);
        footer.summary.TextSize = 14;
        footer.result.Position = UDim2.fromOffset(10, 23);
        footer.result.Size = new UDim2(1, -20, 0, 20);
        footer.result.TextSize = 14;
        footer.stars.Position = UDim2.fromOffset(10, 43);
        footer.stars.Size = new UDim2(1, -20, 0, 22);
        footer.stars.TextSize = 20;
        footer.finish.Position = new UDim2(0, 8, 0, 53);
        footer.finish.Size = new UDim2(0.30, -10, 0, 44);
        footer.runwayButton.Position = new UDim2(0.31, 0, 0, 53);
        footer.runwayButton.Size = new UDim2(0.28, -7, 0, 44);
        footer.restart.Position = new UDim2(0.60, 0, 0, 53);
        footer.restart.Size = new UDim2(0.18, -8, 0, 44);
        footer.nextBrief.Position = new UDim2(0.78, 0, 0, 53);
        footer.nextBrief.Size = new UDim2(0.22, -12, 0, 44);
        return;
    }
    const panelHeight = compact ? 130 : 130;
    const rowY = 80;
    const buttonHeight = 44;
    footer.panel.Position = new UDim2(0, 12, 1, -(panelHeight + 6));
    footer.panel.Size = new UDim2(1, -24, 0, panelHeight);
    footer.summary.Position = UDim2.fromOffset(compact ? 11 : 14, 4);
    footer.summary.Size = new UDim2(1, compact ? -22 : -28, 0, 22);
    footer.summary.TextSize = 14;
    footer.result.Position = UDim2.fromOffset(12, 27);
    footer.result.Size = new UDim2(1, -24, 0, 22);
    footer.result.TextSize = 14;
    footer.stars.Position = UDim2.fromOffset(12, 49);
    footer.stars.Size = new UDim2(1, -24, 0, 24);
    footer.stars.TextSize = 22;
    footer.finish.Position = new UDim2(0, 8, 0, rowY);
    footer.finish.Size = new UDim2(0.30, -10, 0, buttonHeight);
    footer.runwayButton.Position = new UDim2(0.31, 0, 0, rowY);
    footer.runwayButton.Size = new UDim2(0.28, -7, 0, buttonHeight);
    footer.restart.Position = new UDim2(0.60, 0, 0, rowY);
    footer.restart.Size = new UDim2(0.18, -8, 0, buttonHeight);
    footer.nextBrief.Position = new UDim2(0.78, 0, 0, rowY);
    footer.nextBrief.Size = new UDim2(0.22, -12, 0, buttonHeight);
}

function layoutScreen(
    root: Frame,
    body: Frame,
    stage: Frame,
    wardrobe: WardrobeUI,
    header: Frame,
    footer: FooterUI,
    brief: TextLabel,
    runway: RunwayUI,
): void {
    const width = root.AbsoluteSize.X;
    const height = root.AbsoluteSize.Y;
    const shortLandscape = height > 0 && height < 420 && width > height;
    const compact = height > 0 && height < 700;
    const headerHeight = compact ? 58 : 70;
    const bodyTop = compact ? 70 : 86;
    const bodyBottom = 142;
    brief.TextSize = 14;
    header.Visible = !shortLandscape;
    header.Position = new UDim2(0, 12, 0, compact ? 6 : 7);
    header.Size = new UDim2(1, -24, 0, headerHeight);
    body.Position = UDim2.fromOffset(12, shortLandscape ? 8 : bodyTop);
    body.Size = new UDim2(1, -24, 1, -((shortLandscape ? 8 : bodyTop) + (shortLandscape ? 82 : bodyBottom)));
    layoutFooter(footer, compact, shortLandscape);
    setWardrobeCompact(wardrobe, compact, shortLandscape);
    if (shortLandscape) {
        body.Position = UDim2.fromOffset(12, 48);
        body.Size = new UDim2(1, -24, 1, -154);
        runway.panel.Position = UDim2.fromOffset(0, 46);
        runway.panel.Size = new UDim2(1, -168, 1, -56);
        stage.Position = UDim2.fromScale(0, 0);
        stage.Size = new UDim2(0.405, -5, 1, 0);
        wardrobe.panel.Position = new UDim2(0.42, 3, 0, 0);
        wardrobe.panel.Size = new UDim2(0.58, -3, 1, 0);
        return;
    }
    runway.panel.Position = UDim2.fromOffset(12, 176);
    runway.panel.Size = new UDim2(1, -24, 1, -188);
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
    onOpenRunway: () => void,
    onVote: (ownerUserId: number, lookId: number) => void,
): ScreenUI {
    configureProgressionLauncher(playerGui, true);
    const progressionGuiAdded = playerGui.ChildAdded.Connect((child) => {
        if (child.Name !== "ProgressionGui") return;
        task.spawn(() => {
            child.WaitForChild("ProgressionLauncher");
            configureProgressionLauncher(playerGui, true);
        });
    });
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
    const runway = createRunwayPanel(background, onVote, () => {
        runway.panel.Visible = false;
        configureProgressionLauncher(playerGui, true);
    });
    const footer = createFooter(background, onRestart, onNextBrief, () => {
        runway.panel.Visible = !runway.panel.Visible;
        configureProgressionLauncher(playerGui, !runway.panel.Visible);
        if (runway.panel.Visible) onOpenRunway();
    });
    background.GetPropertyChangedSignal("AbsoluteSize").Connect(() => layoutScreen(background, body, stageData.stage, wardrobe, header.panel, footer, stageData.brief, runway));
    task.defer(() => layoutScreen(background, body, stageData.stage, wardrobe, header.panel, footer, stageData.brief, runway));
    gui.Destroying.Connect(() => progressionGuiAdded.Disconnect());
    return {
        wardrobe,
        mannequin: stageData.mannequin,
        challengeTitle: header.title,
        brief: stageData.brief,
        summary: footer.summary,
        result: footer.result,
        stars: footer.stars,
        finish: footer.finish,
        runwayButton: footer.runwayButton,
        runway,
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
