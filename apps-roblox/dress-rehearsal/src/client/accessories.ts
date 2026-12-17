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

function addHat(parent: Instance, piece: OutfitPiece): void {
    const color = colorOf(piece);
    createVerticalCylinder(parent, "HatBrim", new Vector3(0.17, 1.86, 1.28), new Vector3(0, 4.59, 0.02), color);
    createVerticalCylinder(parent, "HatCrown", new Vector3(0.62, 0.8, 0.68), new Vector3(0, 4.77, 0.06), color);
    createVerticalCylinder(parent, "HatRibbon", new Vector3(0.15, 0.84, 0.72), new Vector3(0, 4.57, -0.01), Color3.fromRGB(218, 111, 96));
    createPart(parent, "HatFlower", new Vector3(0.24, 0.24, 0.1), new Vector3(0.34, 4.77, -0.34), Color3.fromRGB(246, 176, 146));
}

function addBag(parent: Instance, piece: OutfitPiece): void {
    const color = colorOf(piece);
    const satchel = piece.name.find("Satchel")[0] !== undefined;
    createPart(parent, "BagBody", new Vector3(0.64, 0.66, 0.42), new Vector3(0.9, 0.84, -0.33), color);
    createPart(parent, "BagBase", new Vector3(0.58, 0.1, 0.38), new Vector3(0.9, 0.52, -0.34), Color3.fromRGB(230, 214, 185), Enum.PartType.Block);
    createPart(parent, "BagFlap", new Vector3(0.57, 0.2, 0.1), new Vector3(0.9, 1.06, -0.57), satchel ? Color3.fromRGB(224, 235, 215) : Color3.fromRGB(238, 221, 190), Enum.PartType.Block);
    createPart(parent, "BagClasp", new Vector3(0.12, 0.15, 0.07), new Vector3(0.9, 0.97, -0.64), palette.gold, Enum.PartType.Block);
    createPart(parent, "BagStrap", new Vector3(0.09, 1.48, 0.07), new Vector3(0.57, 1.78, -0.34), palette.ink, Enum.PartType.Block, new Vector3(0, 0, math.rad(-27)));
    for (let index = -2; index <= 2; index += 1) {
        createPart(parent, `BagStitch${index}`, new Vector3(0.035, 0.035, 0.025), new Vector3(0.73 + index * 0.085, 0.58, -0.55), palette.paper);
    }
}

function addSunglasses(parent: Instance): void {
    createPart(parent, "GlassesBridge", new Vector3(0.2, 0.06, 0.06), new Vector3(0, 3.93, -0.53), palette.coral, Enum.PartType.Block);
    for (const side of [-1, 1]) {
        createPart(parent, `GlassesFrame${side}`, new Vector3(0.4, 0.25, 0.08), new Vector3(side * 0.23, 3.93, -0.52), palette.ink, Enum.PartType.Block);
        createPart(parent, `GlassesLens${side}`, new Vector3(0.3, 0.17, 0.06), new Vector3(side * 0.23, 3.93, -0.575), Color3.fromRGB(140, 183, 183), Enum.PartType.Block, Vector3.zero, Enum.Material.Glass, 0.15);
    }
}

function addUmbrella(parent: Instance, piece: OutfitPiece): void {
    createPart(parent, "UmbrellaHandle", new Vector3(0.08, 1.4, 0.08), new Vector3(-1.08, 2.02, -0.15), palette.ink, Enum.PartType.Block, new Vector3(0, 0, math.rad(-8)));
    createPart(parent, "UmbrellaCanopy", new Vector3(0.9, 0.42, 0.7), new Vector3(-1.08, 2.73, -0.12), colorOf(piece));
    createPart(parent, "UmbrellaTip", new Vector3(0.14, 0.14, 0.14), new Vector3(-1.08, 2.99, -0.12), palette.gold);
}

export function addAccessories(parent: Instance, pieces: readonly OutfitPiece[]): void {
    const hat = pieces.find((piece) => piece.slot === "hat" && !piece.absence);
    const bag = pieces.find((piece) => piece.slot === "bag" && !piece.absence);
    const accessory = pieces.find((piece) => piece.slot === "accessory" && !piece.absence);
    if (hat) addHat(parent, hat);
    if (bag) addBag(parent, bag);
    if (accessory?.name.find("Sunglasses")[0] !== undefined) addSunglasses(parent);
    else if (accessory) addUmbrella(parent, accessory);
}
