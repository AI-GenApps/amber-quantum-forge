import { type OutfitPiece, type OutfitSlot } from "../shared/game-rules";
import { addCorner, addStroke, createFrame, palette } from "./ui-kit";

function garmentColor(piece: OutfitPiece): Color3 {
    const colors: Record<string, Color3> = {
        white: Color3.fromRGB(213, 197, 164),
        sky: Color3.fromRGB(78, 137, 160),
        grey: Color3.fromRGB(128, 137, 136),
        cream: Color3.fromRGB(220, 201, 165),
        orange: Color3.fromRGB(205, 111, 73),
        navy: Color3.fromRGB(45, 66, 84),
        black: Color3.fromRGB(39, 49, 51),
        tan: Color3.fromRGB(174, 130, 79),
        mint: Color3.fromRGB(117, 157, 137),
    };
    return colors[piece.colour] ?? palette.teal;
}

function shape(parent: Instance, name: string, position: UDim2, size: UDim2, color: Color3, radius = 5): Frame {
    const frame = createFrame(parent, name, position, size, color);
    addCorner(frame, radius);
    addStroke(frame, Color3.fromRGB(105, 87, 63), 1, 0.5);
    return frame;
}

function clearArt(parent: Instance): void {
    for (const child of parent.GetChildren()) {
        if (child.IsA("GuiObject")) child.Destroy();
    }
}

function drawTop(parent: Instance, piece: OutfitPiece, color: Color3): void {
    shape(parent, "LeftSleeve", UDim2.fromOffset(7, 18), UDim2.fromOffset(18, 15), color, 6).Rotation = -28;
    shape(parent, "RightSleeve", UDim2.fromOffset(31, 18), UDim2.fromOffset(18, 15), color, 6).Rotation = 28;
    const body = shape(parent, "TailoredTorso", UDim2.fromOffset(14, 16), UDim2.fromOffset(28, 34), color, 8);
    if (piece.name.find("Breton")[0] !== undefined) {
        for (let index = 0; index < 3; index += 1) {
            shape(body, `Stripe${index}`, UDim2.fromOffset(1, 8 + index * 8), new UDim2(1, -2, 0, 2), palette.teal, 1);
        }
    } else {
        shape(body, "CollarLeft", UDim2.fromOffset(7, 2), UDim2.fromOffset(6, 8), palette.paper, 2).Rotation = -24;
        shape(body, "CollarRight", UDim2.fromOffset(15, 2), UDim2.fromOffset(6, 8), palette.paper, 2).Rotation = 24;
    }
}

function drawBottom(parent: Instance, piece: OutfitPiece, color: Color3): void {
    if (piece.name.find("Skirt")[0] !== undefined) {
        shape(parent, "WrapSkirt", UDim2.fromOffset(9, 17), UDim2.fromOffset(42, 30), color, 8);
        shape(parent, "WrapLine", UDim2.fromOffset(28, 19), UDim2.fromOffset(2, 27), palette.sand, 1).Rotation = 22;
        return;
    }
    shape(parent, "LeftTrouser", UDim2.fromOffset(13, 16), UDim2.fromOffset(15, 34), color, 5);
    shape(parent, "RightTrouser", UDim2.fromOffset(32, 16), UDim2.fromOffset(15, 34), color, 5);
    shape(parent, "Waistband", UDim2.fromOffset(11, 13), UDim2.fromOffset(38, 7), palette.sand, 3);
}

function drawShoes(parent: Instance, color: Color3): void {
    shape(parent, "LeftEspadrille", UDim2.fromOffset(8, 32), UDim2.fromOffset(22, 11), color, 7).Rotation = -12;
    shape(parent, "RightEspadrille", UDim2.fromOffset(30, 32), UDim2.fromOffset(22, 11), color, 7).Rotation = 12;
    shape(parent, "LeftSole", UDim2.fromOffset(8, 40), UDim2.fromOffset(22, 4), palette.gold, 2);
    shape(parent, "RightSole", UDim2.fromOffset(30, 40), UDim2.fromOffset(22, 4), palette.gold, 2);
}

function drawHat(parent: Instance, color: Color3): void {
    shape(parent, "HatBrim", UDim2.fromOffset(5, 25), UDim2.fromOffset(48, 10), color, 8);
    shape(parent, "HatCrown", UDim2.fromOffset(16, 10), UDim2.fromOffset(26, 18), color, 7);
    shape(parent, "HatBand", UDim2.fromOffset(16, 24), UDim2.fromOffset(26, 4), palette.coral, 2);
}

function drawBag(parent: Instance, color: Color3): void {
    shape(parent, "BagBody", UDim2.fromOffset(16, 19), UDim2.fromOffset(29, 27), color, 8);
    shape(parent, "BagFlap", UDim2.fromOffset(18, 20), UDim2.fromOffset(25, 10), palette.sand, 5);
    shape(parent, "BagClasp", UDim2.fromOffset(29, 29), UDim2.fromOffset(7, 6), palette.gold, 3);
    const strap = shape(parent, "BagStrap", UDim2.fromOffset(23, 6), UDim2.fromOffset(4, 20), palette.ink, 2);
    strap.Rotation = -38;
}

function drawAccessory(parent: Instance, piece: OutfitPiece, color: Color3): void {
    if (piece.name.find("Sunglasses")[0] !== undefined) {
        shape(parent, "LeftLens", UDim2.fromOffset(9, 21), UDim2.fromOffset(17, 10), color, 5);
        shape(parent, "RightLens", UDim2.fromOffset(32, 21), UDim2.fromOffset(17, 10), color, 5);
        shape(parent, "Bridge", UDim2.fromOffset(25, 24), UDim2.fromOffset(8, 3), palette.coral, 2);
        return;
    }
    shape(parent, "UmbrellaCanopy", UDim2.fromOffset(8, 7), UDim2.fromOffset(42, 17), color, 10);
    shape(parent, "UmbrellaRib", UDim2.fromOffset(28, 20), UDim2.fromOffset(3, 27), palette.ink, 2);
}

function drawSilhouette(parent: Instance, piece: OutfitPiece): void {
    clearArt(parent);
    if (piece.absence) {
        shape(parent, "EmptyThread", UDim2.fromOffset(21, 10), UDim2.fromOffset(20, 38), palette.paper, 10);
        shape(parent, "ThreadDash", UDim2.fromOffset(29, 23), UDim2.fromOffset(4, 13), palette.muted, 2);
        return;
    }
    const color = garmentColor(piece);
    switch (piece.slot) {
        case "top":
            drawTop(parent, piece, color);
            break;
        case "bottom":
            drawBottom(parent, piece, color);
            break;
        case "shoes":
            drawShoes(parent, color);
            break;
        case "bag":
            drawBag(parent, color);
            break;
        case "hat":
            drawHat(parent, color);
            break;
        case "accessory":
            drawAccessory(parent, piece, color);
            break;
    }
}

export function createGarmentIcon(parent: Instance, name: string): Frame {
    const frame = createFrame(parent, name, UDim2.fromOffset(12, 10), UDim2.fromOffset(56, 56), palette.paper);
    addCorner(frame, 12);
    return frame;
}

export function updateGarmentIcon(icon: Frame, piece: OutfitPiece, slot: OutfitSlot): void {
    icon.BackgroundColor3 = piece.absence ? palette.sand : palette.paper;
    drawSilhouette(icon, piece.slot === slot ? piece : { ...piece, slot });
}
