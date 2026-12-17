import { type OutfitPiece } from "../shared/game-rules";
import { palette } from "./ui-kit";
import { createPart, createVerticalCylinder } from "./part-kit";

const fabricColors: Record<string, Color3> = {
    white: Color3.fromRGB(249, 245, 235),
    sky: Color3.fromRGB(120, 180, 197),
    grey: Color3.fromRGB(169, 179, 177),
    cream: Color3.fromRGB(236, 222, 192),
    orange: Color3.fromRGB(215, 125, 92),
    navy: Color3.fromRGB(63, 84, 101),
    black: Color3.fromRGB(55, 64, 66),
    tan: Color3.fromRGB(193, 153, 107),
    mint: Color3.fromRGB(146, 184, 162),
};

function colorOf(piece: OutfitPiece): Color3 {
    return fabricColors[piece.colour] ?? palette.teal;
}

function addStarterTop(parent: Instance): void {
    const linen = Color3.fromRGB(249, 246, 237);
    createPart(parent, "LinenBlouse", new Vector3(1.08, 1.42, 0.72), new Vector3(0, 2.38, -0.12), linen, Enum.PartType.Block);
    createPart(parent, "LinenShoulder", new Vector3(1.46, 0.4, 0.68), new Vector3(0, 2.84, -0.12), linen, Enum.PartType.Block);
    for (const side of [-1, 1]) {
        createPart(parent, `LinenSleeve${side}`, new Vector3(0.46, 0.76, 0.52), new Vector3(side * 0.76, 2.49, -0.1), linen, Enum.PartType.Ball, new Vector3(0, 0, math.rad(side * 9)));
        createPart(parent, `LinenCuff${side}`, new Vector3(0.38, 0.1, 0.45), new Vector3(side * 0.78, 2.12, -0.12), palette.seaGlass, Enum.PartType.Block);
    }
    createPart(parent, "LinenCollarLeft", new Vector3(0.27, 0.14, 0.08), new Vector3(-0.13, 2.99, -0.43), palette.teal, Enum.PartType.Block, new Vector3(0, 0, math.rad(-22)));
    createPart(parent, "LinenCollarRight", new Vector3(0.27, 0.14, 0.08), new Vector3(0.13, 2.99, -0.43), palette.teal, Enum.PartType.Block, new Vector3(0, 0, math.rad(22)));
    createPart(parent, "NecklaceChain", new Vector3(0.05, 0.22, 0.035), new Vector3(0, 2.88, -0.45), palette.gold, Enum.PartType.Block);
    createPart(parent, "NecklacePearl", new Vector3(0.12, 0.12, 0.06), new Vector3(0, 2.76, -0.46), Color3.fromRGB(255, 250, 236));
}

function addTop(parent: Instance, piece: OutfitPiece): void {
    const color = colorOf(piece);
    const jumper = piece.name.find("Jumper")[0] !== undefined;
    createPart(parent, "SelectedBlouse", new Vector3(1.1, jumper ? 1.48 : 1.4, 0.76), new Vector3(0, 2.39, -0.15), color, Enum.PartType.Block);
    createPart(parent, "SelectedShoulders", new Vector3(1.54, 0.4, 0.7), new Vector3(0, 2.84, -0.12), color, Enum.PartType.Block);
    for (const side of [-1, 1]) {
        createPart(parent, `SelectedSleeve${side}`, new Vector3(0.46, jumper ? 1.1 : 0.8, 0.49), new Vector3(side * 0.78, 2.38, -0.12), color, Enum.PartType.Ball, new Vector3(0, 0, math.rad(side * 8)));
        createPart(parent, `SleeveTrim${side}`, new Vector3(0.37, 0.09, 0.46), new Vector3(side * 0.82, jumper ? 1.87 : 2.0, -0.14), palette.sand, Enum.PartType.Block);
    }
    createPart(parent, "TopHem", new Vector3(0.96, 0.1, 0.7), new Vector3(0, 1.76, -0.16), palette.sand, Enum.PartType.Block);
    if (piece.name.find("Breton")[0] !== undefined) {
        for (let index = 0; index < 4; index += 1) {
            createPart(parent, `BretonStripe${index}`, new Vector3(0.78, 0.055, 0.035), new Vector3(0, 2.65 - index * 0.22, -0.525), palette.teal, Enum.PartType.Block);
        }
    } else {
        createPart(parent, "CollarLeft", new Vector3(0.29, 0.16, 0.1), new Vector3(-0.15, 2.96, -0.5), palette.paper, Enum.PartType.Block, new Vector3(0, 0, math.rad(-24)));
        createPart(parent, "CollarRight", new Vector3(0.29, 0.16, 0.1), new Vector3(0.15, 2.96, -0.5), palette.paper, Enum.PartType.Block, new Vector3(0, 0, math.rad(24)));
        for (let index = 0; index < 3; index += 1) {
            createPart(parent, `ShirtButton${index}`, new Vector3(0.055, 0.055, 0.035), new Vector3(0, 2.68 - index * 0.18, -0.54), palette.gold);
        }
    }
}

function addStarterBottom(parent: Instance): void {
    const skirt = Color3.fromRGB(212, 232, 226);
    createVerticalCylinder(parent, "StarterMidiSkirt", new Vector3(1.72, 1.5, 0.94), new Vector3(0, 0.78, -0.02), skirt);
    createPart(parent, "StarterWaistband", new Vector3(0.98, 0.16, 0.76), new Vector3(0, 1.56, -0.09), Color3.fromRGB(119, 166, 159), Enum.PartType.Block);
    for (let index = -2; index <= 2; index += 1) {
        createPart(parent, `StarterPleat${index}`, new Vector3(0.025, 1.15, 0.035), new Vector3(index * 0.2, 0.77, -0.5), Color3.fromRGB(242, 246, 235), Enum.PartType.Block);
    }
}

function addBottom(parent: Instance, piece: OutfitPiece): void {
    const color = colorOf(piece);
    if (piece.name.find("Skirt")[0] !== undefined) {
        createVerticalCylinder(parent, "SelectedWrapSkirt", new Vector3(1.66, 1.5, 0.94), new Vector3(0, 0.82, -0.04), color);
        createPart(parent, "SkirtWaistband", new Vector3(1.0, 0.16, 0.78), new Vector3(0, 1.57, -0.1), palette.seaGlass, Enum.PartType.Block);
        createPart(parent, "WrapPanel", new Vector3(0.48, 1.34, 0.08), new Vector3(0.19, 0.81, -0.51), color, Enum.PartType.Block, new Vector3(0, 0, math.rad(12)));
        createPart(parent, "WrapStitch", new Vector3(0.035, 1.04, 0.035), new Vector3(0.43, 0.82, -0.56), palette.paper, Enum.PartType.Block, new Vector3(0, 0, math.rad(12)));
        return;
    }
    createPart(parent, "LeftTrouser", new Vector3(0.58, 1.94, 0.7), new Vector3(-0.3, 0.13, -0.09), color, Enum.PartType.Block);
    createPart(parent, "RightTrouser", new Vector3(0.58, 1.94, 0.7), new Vector3(0.3, 0.13, -0.09), color, Enum.PartType.Block);
    createPart(parent, "TailoredWaistband", new Vector3(1.02, 0.18, 0.74), new Vector3(0, 1.43, -0.12), palette.seaGlass, Enum.PartType.Block);
    createPart(parent, "TrouserCreaseLeft", new Vector3(0.035, 1.5, 0.03), new Vector3(-0.3, 0.08, -0.45), Color3.fromRGB(244, 238, 223), Enum.PartType.Block);
    createPart(parent, "TrouserCreaseRight", new Vector3(0.035, 1.5, 0.03), new Vector3(0.3, 0.08, -0.45), Color3.fromRGB(244, 238, 223), Enum.PartType.Block);
}

function addShoes(parent: Instance, piece: OutfitPiece | undefined): void {
    const boots = piece?.name.find("Boots")[0] !== undefined;
    const color = piece ? colorOf(piece) : Color3.fromRGB(234, 219, 207);
    for (const side of [-1, 1]) {
        const x = side * 0.31;
        createPart(parent, `ShoeSole${side}`, new Vector3(0.46, 0.12, 0.7), new Vector3(x, -1.51, -0.12), palette.gold, Enum.PartType.Block);
        createPart(parent, `ShoeToe${side}`, new Vector3(0.46, 0.28, 0.7), new Vector3(x, -1.36, -0.15), color);
        if (boots) {
            createPart(parent, `BootShaft${side}`, new Vector3(0.4, 0.72, 0.48), new Vector3(x, -0.88, 0.01), color);
            createPart(parent, `BootLoop${side}`, new Vector3(0.1, 0.18, 0.06), new Vector3(x, -0.58, -0.25), palette.sand, Enum.PartType.Block);
        } else {
            createPart(parent, `ShoeStrap${side}`, new Vector3(0.38, 0.09, 0.08), new Vector3(x, -1.28, -0.48), palette.sand, Enum.PartType.Block, new Vector3(0, 0, math.rad(side * 8)));
            createPart(parent, `ShoeBuckle${side}`, new Vector3(0.08, 0.08, 0.05), new Vector3(x + side * 0.1, -1.28, -0.52), palette.gold, Enum.PartType.Block);
        }
    }
}

export function addGarments(parent: Instance, selected: readonly OutfitPiece[]): void {
    const top = selected.find((piece) => piece.slot === "top" && !piece.absence);
    const bottom = selected.find((piece) => piece.slot === "bottom" && !piece.absence);
    const shoes = selected.find((piece) => piece.slot === "shoes" && !piece.absence);
    if (top) addTop(parent, top);
    else addStarterTop(parent);
    if (bottom) addBottom(parent, bottom);
    else addStarterBottom(parent);
    addShoes(parent, shoes);
}
