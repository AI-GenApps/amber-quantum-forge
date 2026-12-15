import { type GameSnapshot, type OutfitPiece, type OutfitSlot } from "../shared/game-rules";
import { createMannequinPreview, type MannequinPreview } from "./mannequin";
import { addCorner, addStroke, createButton, createFrame, createText, palette } from "./ui-kit";
import { createWardrobePanel, type WardrobeUI } from "./wardrobe";

export type ScreenUI = {
    body: Frame;
    stage: Frame;
    wardrobe: WardrobeUI;
    mannequin: MannequinPreview;
    challengeTitle: TextLabel;
    brief: TextLabel;
    summary: TextLabel;
    result: TextLabel;
    finish: TextButton;
};

function createHeader(parent: Instance): TextLabel {
    const header = createFrame(parent, "EditorialMasthead", UDim2.fromOffset(12, 8), new UDim2(1, -24, 0, 80), palette.tealDeep);
    addCorner(header, 18);
    createFrame(header, "MastheadRule", UDim2.fromOffset(14, 13), UDim2.fromOffset(3, 52), palette.gold, 0);
    createText(header, "Collection", "DRESS REHEARSAL  ·  RIVIERA SUMMER", UDim2.fromOffset(27, 7), new UDim2(1, -40, 0, 17), 10, palette.gold, Enum.Font.GothamBold);
    const title = createText(header, "ChallengeTitle", "Harbour Lunch", UDim2.fromOffset(26, 23), new UDim2(0.63, 0, 0, 32), 26, palette.white, Enum.Font.Bodoni);
    createText(header, "ClientLine", "MIREILLE  ·  LOOK 01", new UDim2(0.66, 0, 0, 31), new UDim2(0.31, -10, 0, 20), 9, palette.seaGlass, Enum.Font.GothamBold, Enum.TextXAlignment.Right);
    return title;
}

function createStage(parent: Instance): { stage: Frame; mannequin: MannequinPreview; brief: TextLabel } {
    const stage = createFrame(parent, "LookbookStage", new UDim2(), new UDim2(), palette.card);
    addCorner(stage, 20);
    addStroke(stage, palette.line, 1, 0.1);
    createText(stage, "StageEyebrow", "THE LOOKBOOK  /  01", UDim2.fromOffset(15, 10), new UDim2(0.55, 0, 0, 18), 10, palette.coral, Enum.Font.GothamBold);
    createText(stage, "StageNote", "HARBOUR EDITION", new UDim2(0.56, 0, 0, 10), new UDim2(0.4, -15, 0, 18), 9, palette.muted, Enum.Font.GothamBold, Enum.TextXAlignment.Right);
    const mannequin = createMannequinPreview(stage);
    const plaque = createFrame(stage, "LookbookPlaque", new UDim2(0.08, 0, 0.835, 0), new UDim2(0.84, 0, 0.12, 0), palette.paper);
    addCorner(plaque, 10);
    createText(plaque, "PlaqueTitle", "MIREILLE'S FITTING", UDim2.fromOffset(10, 3), new UDim2(1, -20, 0, 16), 9, palette.coral, Enum.Font.GothamBold);
    const brief = createText(plaque, "ClientBrief", "Keep it airy and shaded for lunch on the quay.", UDim2.fromOffset(10, 18), new UDim2(1, -20, 0, 26), 12, palette.ink, Enum.Font.GothamMedium);
    const stamp = createFrame(stage, "CanvasStamp", new UDim2(0.73, 0, 0.17, 0), UDim2.fromOffset(48, 48), palette.coral);
    addCorner(stamp, 24);
    createText(stamp, "StampNumber", "01", new UDim2(), new UDim2(1, 0, 1, 0), 15, palette.white, Enum.Font.Bodoni, Enum.TextXAlignment.Center);
    return { stage, mannequin, brief };
}

function createFooter(parent: Instance, onRestart: () => void): { summary: TextLabel; result: TextLabel; finish: TextButton } {
    const footer = createFrame(parent, "FittingActions", new UDim2(0, 12, 1, -98), new UDim2(1, -24, 0, 88), palette.card);
    addCorner(footer, 18);
    addStroke(footer, palette.line, 1, 0.08);
    const summary = createText(footer, "LiveScore", "WARMTH 0 / 2    ·    SHADE NEEDED    ·    0 / 6 PIECES", UDim2.fromOffset(14, 5), new UDim2(1, -28, 0, 18), 10, palette.coral, Enum.Font.GothamBold);
    const result = createText(footer, "ResultStatus", "Choose pieces to style Mireille's look.", UDim2.fromOffset(14, 23), new UDim2(1, -28, 0, 18), 11, palette.muted, Enum.Font.GothamMedium);
    const finish = createButton(footer, "FinishLook", "FINISH LOOK", new UDim2(0, 10, 0, 46), new UDim2(0.66, -13, 0, 34), palette.teal, palette.white, 14);
    finish.Font = Enum.Font.GothamBold;
    const restart = createButton(footer, "StartOver", "START OVER", new UDim2(0.66, 3, 0, 46), new UDim2(0.34, -13, 0, 34), palette.sand, palette.ink, 12);
    restart.Activated.Connect(onRestart);
    return { summary, result, finish };
}

function layoutScreen(body: Frame, stage: Frame, wardrobe: WardrobeUI): void {
    const width = body.AbsoluteSize.X;
    if (width < 720) {
        stage.Position = new UDim2(0, 0, 0, 0);
        stage.Size = new UDim2(1, 0, 0.43, -5);
        wardrobe.panel.Position = new UDim2(0, 0, 0.45, 0);
        wardrobe.panel.Size = new UDim2(1, 0, 0.55, 0);
        return;
    }
    stage.Position = new UDim2(0, 0, 0, 0);
    stage.Size = new UDim2(0.445, -7, 1, 0);
    wardrobe.panel.Position = new UDim2(0.46, 4, 0, 0);
    wardrobe.panel.Size = new UDim2(0.54, -4, 1, 0);
}

export function createScreen(
    playerGui: PlayerGui,
    onSelectSlot: (slot: OutfitSlot) => void,
    onChoose: (index: number) => void,
    onRestart: () => void,
): ScreenUI {
    const gui = new Instance("ScreenGui");
    gui.Name = "DressRehearsalUI";
    gui.ResetOnSpawn = false;
    gui.IgnoreGuiInset = false;
    gui.ScreenInsets = Enum.ScreenInsets.CoreUISafeInsets;
    gui.SafeAreaCompatibility = Enum.SafeAreaCompatibility.None;
    gui.DisplayOrder = 20;
    gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling;
    gui.Parent = playerGui;
    const background = createFrame(gui, "PaperBackdrop", new UDim2(), new UDim2(1, 0, 1, 0), palette.paper);
    createFrame(background, "LeftBinding", new UDim2(0, 0, 0, 0), new UDim2(0, 6, 1, 0), palette.coral);
    const challengeTitle = createHeader(background);
    const body = createFrame(background, "FittingWorkspace", UDim2.fromOffset(12, 96), new UDim2(1, -24, 1, -202), palette.paper, 1);
    const stageData = createStage(body);
    const wardrobe = createWardrobePanel(body, onSelectSlot, onChoose);
    const footer = createFooter(background, onRestart);
    body.GetPropertyChangedSignal("AbsoluteSize").Connect(() => layoutScreen(body, stageData.stage, wardrobe));
    task.defer(() => layoutScreen(body, stageData.stage, wardrobe));
    return {
        body,
        stage: stageData.stage,
        wardrobe,
        mannequin: stageData.mannequin,
        challengeTitle,
        brief: stageData.brief,
        summary: footer.summary,
        result: footer.result,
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
