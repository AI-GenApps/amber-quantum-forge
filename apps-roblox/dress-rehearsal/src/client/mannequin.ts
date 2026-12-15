import { type OutfitPiece } from "../shared/game-rules";
import { createAtelier } from "./atelier";
import { addAccessories } from "./accessories";
import { createCharacter } from "./character";
import { addGarments } from "./garments";
import { addCorner, createFrame, palette } from "./ui-kit";

type OutfitMotion = {
    tween: Tween;
    connection: RBXScriptConnection;
    pivot: CFrameValue;
};

export type MannequinPreview = {
    viewport: ViewportFrame;
    world: WorldModel;
    camera: Camera;
    outfit: Model | undefined;
    motion: OutfitMotion | undefined;
    selectionKey: string | undefined;
};

function stopMotion(preview: MannequinPreview): void {
    const motion = preview.motion;
    if (!motion) return;
    motion.tween.Cancel();
    motion.connection.Disconnect();
    motion.pivot.Destroy();
    preview.motion = undefined;
}

function animateOutfit(preview: MannequinPreview, outfit: Model): void {
    const base = outfit.GetPivot();
    const start = new CFrame(new Vector3(base.Position.X, base.Position.Y - 0.15, base.Position.Z))
        .ToWorldSpace(CFrame.Angles(0, math.rad(-3), 0));
    outfit.PivotTo(start);
    const pivot = new Instance("CFrameValue");
    pivot.Value = start;
    const connection = pivot.GetPropertyChangedSignal("Value").Connect(() => outfit.PivotTo(pivot.Value));
    const tweenService = game.GetService("TweenService");
    const tween = tweenService.Create(pivot, new TweenInfo(0.26, Enum.EasingStyle.Back, Enum.EasingDirection.Out), { Value: base });
    const motion = { tween, connection, pivot };
    preview.motion = motion;
    tween.Completed.Connect(() => {
        if (preview.motion !== motion) return;
        connection.Disconnect();
        pivot.Destroy();
        preview.motion = undefined;
    });
    tween.Play();
}

export function createMannequinPreview(parent: Instance): MannequinPreview {
    const backing = createFrame(parent, "AtelierBackdrop", new UDim2(0.035, 0, 0.055, 0), new UDim2(0.93, 0, 0.8, 0), palette.seaGlass);
    addCorner(backing, 20);
    const viewport = new Instance("ViewportFrame");
    viewport.Name = "OutfitViewport";
    viewport.Position = new UDim2(0.035, 0, 0.055, 0);
    viewport.Size = new UDim2(0.93, 0, 0.8, 0);
    viewport.BackgroundTransparency = 1;
    viewport.BorderSizePixel = 0;
    viewport.Ambient = Color3.fromRGB(245, 241, 230);
    viewport.LightColor = Color3.fromRGB(255, 255, 255);
    viewport.LightDirection = new Vector3(0.15, -0.3, -1).Unit;
    viewport.Parent = parent;
    const world = new Instance("WorldModel");
    world.Name = "RivieraLookbookWorld";
    world.Parent = viewport;
    createAtelier(world);
    const camera = new Instance("Camera");
    camera.Name = "LookbookCamera";
    camera.FieldOfView = 45;
    camera.CFrame = CFrame.lookAt(new Vector3(0, 1.65, -9.2), new Vector3(0, 1.7, 0));
    camera.Parent = viewport;
    viewport.CurrentCamera = camera;
    const preview: MannequinPreview = { viewport, world, camera, outfit: undefined, motion: undefined, selectionKey: undefined };
    renderMannequin(preview, []);
    return preview;
}

export function renderMannequin(preview: MannequinPreview, pieces: readonly OutfitPiece[]): void {
    const selectionKey = pieces.map((piece) => piece.id).join("|");
    if (selectionKey === preview.selectionKey) return;
    stopMotion(preview);
    preview.outfit?.Destroy();
    const outfit = new Instance("Model");
    outfit.Name = "MireilleLook";
    outfit.Parent = preview.world;
    createCharacter(outfit);
    addGarments(outfit, pieces);
    addAccessories(outfit, pieces);
    preview.outfit = outfit;
    preview.selectionKey = selectionKey;
    animateOutfit(preview, outfit);
}
