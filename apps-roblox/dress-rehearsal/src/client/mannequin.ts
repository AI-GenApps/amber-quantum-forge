import { type OutfitPiece } from "../shared/game-rules";
import { addCorner, createFrame, palette } from "./ui-kit";

export type MannequinPreview = {
    viewport: ViewportFrame;
    world: WorldModel;
    camera: Camera;
    outfit: Model | undefined;
};

const fabricColors: Record<string, Color3> = {
    white: Color3.fromRGB(242, 236, 222),
    sky: Color3.fromRGB(74, 133, 158),
    grey: Color3.fromRGB(124, 134, 136),
    cream: Color3.fromRGB(220, 198, 157),
    orange: Color3.fromRGB(201, 105, 70),
    navy: Color3.fromRGB(43, 65, 84),
    black: Color3.fromRGB(38, 48, 51),
    tan: Color3.fromRGB(174, 129, 78),
    mint: Color3.fromRGB(114, 157, 135),
};

function createPart(
    parent: Instance,
    name: string,
    size: Vector3,
    position: Vector3,
    color: Color3,
    shape: Enum.PartType = Enum.PartType.Ball,
    rotation = Vector3.zero,
    material: Enum.Material = Enum.Material.SmoothPlastic,
): Part {
    const part = new Instance("Part");
    part.Name = name;
    part.Anchored = true;
    part.CanCollide = false;
    part.CastShadow = false;
    part.Shape = shape;
    part.Size = size;
    part.Color = color;
    part.Material = material;
    part.CFrame = new CFrame(position).ToWorldSpace(CFrame.Angles(rotation.X, rotation.Y, rotation.Z));
    part.Parent = parent;
    return part;
}

function verticalCylinder(parent: Instance, name: string, size: Vector3, position: Vector3, color: Color3): Part {
    return createPart(parent, name, size, position, color, Enum.PartType.Cylinder, new Vector3(0, 0, math.rad(90)));
}

function createBackdrop(world: WorldModel): void {
    const scene = new Instance("Model");
    scene.Name = "RivieraAtelier";
    scene.Parent = world;
    createPart(scene, "SeaGlassWall", new Vector3(7, 8, 0.25), new Vector3(0, 1.55, 2.4), Color3.fromRGB(171, 204, 202), Enum.PartType.Block);
    createPart(scene, "SunDisk", new Vector3(2.35, 2.35, 0.12), new Vector3(1.25, 3.18, 2.18), Color3.fromRGB(232, 195, 132), Enum.PartType.Ball);
    createPart(scene, "LeftCurtain", new Vector3(0.24, 7.9, 0.28), new Vector3(-3.22, 1.6, 2.12), Color3.fromRGB(231, 221, 198), Enum.PartType.Block);
    createPart(scene, "RightCurtain", new Vector3(0.24, 7.9, 0.28), new Vector3(3.22, 1.6, 2.12), Color3.fromRGB(231, 221, 198), Enum.PartType.Block);
    createPart(scene, "StudioFloor", new Vector3(7, 0.26, 3.4), new Vector3(0, -2.18, 0.8), Color3.fromRGB(227, 212, 184), Enum.PartType.Block, Vector3.zero, Enum.Material.WoodPlanks);
    createPart(scene, "Rug", new Vector3(3.8, 0.1, 1.6), new Vector3(0, -2.02, -0.35), Color3.fromRGB(191, 116, 83), Enum.PartType.Block);
}

function addStand(parent: Instance): void {
    verticalCylinder(parent, "BrassBase", new Vector3(0.13, 1.55, 1.55), new Vector3(0, -1.93, 0.28), palette.gold);
    verticalCylinder(parent, "WalnutPedestal", new Vector3(0.18, 1.05, 1.05), new Vector3(0, -1.8, 0.28), Color3.fromRGB(125, 83, 56));
    verticalCylinder(parent, "WalnutStand", new Vector3(2.3, 0.17, 0.17), new Vector3(0, -0.62, 0.33), Color3.fromRGB(135, 92, 63));
    verticalCylinder(parent, "BrassCollar", new Vector3(0.28, 0.28, 0.28), new Vector3(0, 0.52, 0.33), palette.gold);
}

function hasGarment(pieces: readonly OutfitPiece[], slot: OutfitPiece["slot"]): boolean {
    return pieces.some((piece) => piece.slot === slot && !piece.absence);
}

function addCanvasOutfit(parent: Instance, selected: readonly OutfitPiece[]): void {
    const blouse = Color3.fromRGB(239, 230, 211);
    const trousers = Color3.fromRGB(119, 135, 126);
    const shoes = Color3.fromRGB(135, 111, 83);
    if (!hasGarment(selected, "top")) {
        createPart(parent, "CanvasBlouse", new Vector3(1.08, 1.65, 0.68), new Vector3(0, 2.0, -0.06), blouse, Enum.PartType.Block);
        createPart(parent, "CanvasShoulders", new Vector3(1.58, 0.34, 0.66), new Vector3(0, 2.62, -0.05), blouse, Enum.PartType.Block);
        createPart(parent, "CanvasLeftSleeve", new Vector3(0.42, 1.34, 0.43), new Vector3(-0.88, 1.94, -0.02), blouse, Enum.PartType.Ball, new Vector3(0, 0, math.rad(-8)));
        createPart(parent, "CanvasRightSleeve", new Vector3(0.42, 1.34, 0.43), new Vector3(0.88, 1.94, -0.02), blouse, Enum.PartType.Ball, new Vector3(0, 0, math.rad(8)));
        createPart(parent, "CanvasHem", new Vector3(0.86, 0.2, 0.66), new Vector3(0, 1.18, -0.06), blouse, Enum.PartType.Block);
        createPart(parent, "CanvasCollarLeft", new Vector3(0.25, 0.14, 0.1), new Vector3(-0.14, 2.7, -0.43), palette.sand, Enum.PartType.Block, new Vector3(0, 0, math.rad(-22)));
        createPart(parent, "CanvasCollarRight", new Vector3(0.25, 0.14, 0.1), new Vector3(0.14, 2.7, -0.43), palette.sand, Enum.PartType.Block, new Vector3(0, 0, math.rad(22)));
        for (let index = 0; index < 3; index += 1) {
            createPart(parent, `CanvasButton${index}`, new Vector3(0.05, 0.05, 0.04), new Vector3(0, 2.42 - index * 0.2, -0.46), palette.gold);
        }
    }
    if (!hasGarment(selected, "bottom")) {
        createPart(parent, "CanvasLeftTrouser", new Vector3(0.56, 2.25, 0.6), new Vector3(-0.31, -0.13, -0.05), trousers);
        createPart(parent, "CanvasRightTrouser", new Vector3(0.56, 2.25, 0.6), new Vector3(0.31, -0.13, -0.05), trousers);
        createPart(parent, "CanvasBelt", new Vector3(0.92, 0.13, 0.68), new Vector3(0, 1.02, -0.09), Color3.fromRGB(95, 108, 101), Enum.PartType.Block);
        createPart(parent, "CanvasBuckle", new Vector3(0.13, 0.13, 0.06), new Vector3(0, 1.02, -0.45), palette.gold, Enum.PartType.Block);
    }
    if (!hasGarment(selected, "shoes")) {
        createPart(parent, "CanvasLeftShoe", new Vector3(0.72, 0.32, 1.0), new Vector3(-0.35, -1.48, -0.22), shoes);
        createPart(parent, "CanvasRightShoe", new Vector3(0.72, 0.32, 1.0), new Vector3(0.35, -1.48, -0.22), shoes);
    }
}

function addDressForm(parent: Instance, selected: readonly OutfitPiece[]): void {
    const linen = Color3.fromRGB(226, 211, 181);
    createPart(parent, "LeftLegForm", new Vector3(0.54, 1.72, 0.55), new Vector3(-0.32, -0.5, 0), linen);
    createPart(parent, "RightLegForm", new Vector3(0.54, 1.72, 0.55), new Vector3(0.32, -0.5, 0), linen);
    createPart(parent, "LeftFootForm", new Vector3(0.72, 0.3, 1.0), new Vector3(-0.35, -1.48, -0.2), linen);
    createPart(parent, "RightFootForm", new Vector3(0.72, 0.3, 1.0), new Vector3(0.35, -1.48, -0.2), linen);
    createPart(parent, "HipForm", new Vector3(1.16, 0.98, 0.7), new Vector3(0, 0.47, 0), linen);
    createPart(parent, "WaistForm", new Vector3(0.82, 0.88, 0.62), new Vector3(0, 1.15, 0), linen);
    createPart(parent, "TorsoForm", new Vector3(1.12, 1.7, 0.7), new Vector3(0, 2.02, 0), linen);
    createPart(parent, "ShoulderForm", new Vector3(1.62, 0.46, 0.68), new Vector3(0, 2.63, 0), linen);
    createPart(parent, "NeckForm", new Vector3(0.4, 0.5, 0.4), new Vector3(0, 2.98, 0), linen);
    createPart(parent, "PorcelainHead", new Vector3(0.8, 0.86, 0.72), new Vector3(0, 3.62, 0), linen);
    createPart(parent, "LeftArmForm", new Vector3(0.4, 1.72, 0.43), new Vector3(-0.9, 1.74, 0), linen, Enum.PartType.Ball, new Vector3(0, 0, math.rad(-7)));
    createPart(parent, "RightArmForm", new Vector3(0.4, 1.72, 0.43), new Vector3(0.9, 1.74, 0), linen, Enum.PartType.Ball, new Vector3(0, 0, math.rad(7)));
    createPart(parent, "LeftHandForm", new Vector3(0.34, 0.42, 0.34), new Vector3(-0.93, 0.78, 0), linen);
    createPart(parent, "RightHandForm", new Vector3(0.34, 0.42, 0.34), new Vector3(0.93, 0.78, 0), linen);
    addStand(parent);
    addCanvasOutfit(parent, selected);
}

function pieceColor(piece: OutfitPiece): Color3 {
    return fabricColors[piece.colour] ?? palette.teal;
}

function drawTop(parent: Instance, piece: OutfitPiece): void {
    const color = pieceColor(piece);
    createPart(parent, "SelectedTop", new Vector3(1.14, 1.75, 0.72), new Vector3(0, 2.02, -0.08), color, Enum.PartType.Block);
    createPart(parent, "SelectedShoulders", new Vector3(1.68, 0.5, 0.72), new Vector3(0, 2.62, -0.08), color, Enum.PartType.Block);
    createPart(parent, "SelectedHem", new Vector3(0.9, 0.18, 0.7), new Vector3(0, 1.18, -0.08), color, Enum.PartType.Block);
    createPart(parent, "SelectedLeftSleeve", new Vector3(0.44, 1.4, 0.46), new Vector3(-0.9, 1.94, -0.07), color, Enum.PartType.Ball, new Vector3(0, 0, math.rad(-8)));
    createPart(parent, "SelectedRightSleeve", new Vector3(0.44, 1.4, 0.46), new Vector3(0.9, 1.94, -0.07), color, Enum.PartType.Ball, new Vector3(0, 0, math.rad(8)));
    if (piece.name.find("Breton")[0] !== undefined) {
        for (let index = 0; index < 4; index += 1) {
            createPart(parent, `BretonStripe${index}`, new Vector3(0.8, 0.045, 0.035), new Vector3(0, 2.48 - index * 0.2, -0.49), palette.white, Enum.PartType.Block);
        }
    } else {
        createPart(parent, "CollarLeft", new Vector3(0.26, 0.15, 0.1), new Vector3(-0.15, 2.68, -0.49), palette.paper, Enum.PartType.Block, new Vector3(0, 0, math.rad(-24)));
        createPart(parent, "CollarRight", new Vector3(0.26, 0.15, 0.1), new Vector3(0.15, 2.68, -0.49), palette.paper, Enum.PartType.Block, new Vector3(0, 0, math.rad(24)));
        for (let index = 0; index < 3; index += 1) {
            createPart(parent, `ShirtButton${index}`, new Vector3(0.055, 0.055, 0.04), new Vector3(0, 2.41 - index * 0.19, -0.52), palette.gold);
        }
    }
}

function drawBottom(parent: Instance, piece: OutfitPiece): void {
    const color = pieceColor(piece);
    if (piece.name.find("Skirt")[0] !== undefined) {
        verticalCylinder(parent, "SelectedWrapSkirt", new Vector3(1.28, 1.48, 1.12), new Vector3(0, 0.34, -0.04), color);
        createPart(parent, "WrapSkirtSeam", new Vector3(0.09, 1.1, 0.07), new Vector3(0.38, 0.28, -0.57), palette.sand, Enum.PartType.Block, new Vector3(0, 0, math.rad(18)));
    } else {
        createPart(parent, "SelectedLeftTrouser", new Vector3(0.62, 2.3, 0.66), new Vector3(-0.31, -0.15, -0.11), color);
        createPart(parent, "SelectedRightTrouser", new Vector3(0.62, 2.3, 0.66), new Vector3(0.31, -0.15, -0.11), color);
        createPart(parent, "TrousersWaistband", new Vector3(0.92, 0.13, 0.7), new Vector3(0, 1.02, -0.15), palette.sand, Enum.PartType.Block);
    }
}

function drawShoes(parent: Instance, piece: OutfitPiece): void {
    const color = pieceColor(piece);
    createPart(parent, "SelectedLeftShoe", new Vector3(0.76, 0.32, 1.1), new Vector3(-0.35, -1.48, -0.25), color);
    createPart(parent, "SelectedRightShoe", new Vector3(0.76, 0.32, 1.1), new Vector3(0.35, -1.48, -0.25), color);
    verticalCylinder(parent, "LeftSole", new Vector3(0.08, 0.71, 0.28), new Vector3(-0.35, -1.63, -0.25), palette.gold);
    verticalCylinder(parent, "RightSole", new Vector3(0.08, 0.71, 0.28), new Vector3(0.35, -1.63, -0.25), palette.gold);
}

function drawHat(parent: Instance, piece: OutfitPiece): void {
    const color = pieceColor(piece);
    verticalCylinder(parent, "SelectedHatBrim", new Vector3(0.12, 1.78, 1.46), new Vector3(0, 4.05, 0), color);
    verticalCylinder(parent, "SelectedHatCrown", new Vector3(0.4, 0.86, 0.78), new Vector3(0, 4.3, 0), color);
    verticalCylinder(parent, "HatRibbon", new Vector3(0.08, 0.8, 0.76), new Vector3(0, 4.17, -0.01), palette.coral);
}

function drawBag(parent: Instance, piece: OutfitPiece): void {
    const color = pieceColor(piece);
    createPart(parent, "SelectedBag", new Vector3(0.68, 0.75, 0.4), new Vector3(0.94, 0.5, -0.42), color, Enum.PartType.Block);
    createPart(parent, "BagFlap", new Vector3(0.56, 0.19, 0.44), new Vector3(0.94, 0.72, -0.45), palette.sand, Enum.PartType.Block);
    createPart(parent, "BagClasp", new Vector3(0.12, 0.14, 0.08), new Vector3(0.94, 0.63, -0.7), palette.gold, Enum.PartType.Block);
    createPart(parent, "BagStrap", new Vector3(0.09, 1.65, 0.07), new Vector3(0.56, 1.54, -0.46), palette.ink, Enum.PartType.Block, new Vector3(0, 0, math.rad(-31)));
}

function drawAccessory(parent: Instance, piece: OutfitPiece): void {
    if (piece.name.find("Sunglasses")[0] !== undefined) {
        createPart(parent, "SunglassesBridge", new Vector3(0.22, 0.07, 0.12), new Vector3(0, 3.68, -0.39), palette.coral, Enum.PartType.Block);
        createPart(parent, "LeftSunglassLens", new Vector3(0.38, 0.2, 0.12), new Vector3(-0.28, 3.68, -0.39), palette.ink, Enum.PartType.Ball);
        createPart(parent, "RightSunglassLens", new Vector3(0.38, 0.2, 0.12), new Vector3(0.28, 3.68, -0.39), palette.ink, Enum.PartType.Ball);
        return;
    }
    const color = pieceColor(piece);
    createPart(parent, "UmbrellaHandle", new Vector3(0.09, 1.4, 0.09), new Vector3(-1.14, 1.42, -0.26), palette.ink, Enum.PartType.Block, new Vector3(0, 0, math.rad(-8)));
    createPart(parent, "UmbrellaCanopy", new Vector3(0.75, 0.38, 0.75), new Vector3(-1.14, 2.2, -0.26), color);
}

function drawPiece(parent: Instance, piece: OutfitPiece): void {
    if (piece.absence) return;
    switch (piece.slot) {
        case "top":
            drawTop(parent, piece);
            break;
        case "bottom":
            drawBottom(parent, piece);
            break;
        case "shoes":
            drawShoes(parent, piece);
            break;
        case "bag":
            drawBag(parent, piece);
            break;
        case "hat":
            drawHat(parent, piece);
            break;
        case "accessory":
            drawAccessory(parent, piece);
            break;
    }
}

export function createMannequinPreview(parent: Instance): MannequinPreview {
    const backing = createFrame(parent, "AtelierBackdrop", new UDim2(0.055, 0, 0.13, 0), new UDim2(0.89, 0, 0.69, 0), palette.seaGlass);
    addCorner(backing, 18);
    const viewport = new Instance("ViewportFrame");
    viewport.Name = "OutfitViewport";
    viewport.Position = new UDim2(0.055, 0, 0.13, 0);
    viewport.Size = new UDim2(0.89, 0, 0.69, 0);
    viewport.BackgroundTransparency = 1;
    viewport.BorderSizePixel = 0;
    viewport.Ambient = Color3.fromRGB(190, 200, 193);
    viewport.LightColor = Color3.fromRGB(255, 244, 222);
    viewport.LightDirection = new Vector3(-1, -1, -1);
    viewport.Parent = parent;
    const world = new Instance("WorldModel");
    world.Name = "DressRehearsalWorld";
    world.Parent = viewport;
    createBackdrop(world);
    const camera = new Instance("Camera");
    camera.Name = "AtelierCamera";
    camera.FieldOfView = 42;
    camera.CFrame = CFrame.lookAt(new Vector3(0, 1.42, -9.2), new Vector3(0, 1.34, 0));
    camera.Parent = viewport;
    viewport.CurrentCamera = camera;
    const preview = { viewport, world, camera, outfit: undefined };
    renderMannequin(preview, []);
    return preview;
}

export function renderMannequin(preview: MannequinPreview, pieces: readonly OutfitPiece[]): void {
    preview.outfit?.Destroy();
    const outfit = new Instance("Model");
    outfit.Name = "StyledMannequin";
    outfit.Parent = preview.world;
    addDressForm(outfit, pieces);
    for (const piece of pieces) drawPiece(outfit, piece);
    preview.outfit = outfit;
}
