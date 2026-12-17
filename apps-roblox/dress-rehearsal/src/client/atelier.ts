import { createPart, createVerticalCylinder } from "./part-kit";

const frame = Color3.fromRGB(248, 239, 222);
const coral = Color3.fromRGB(218, 132, 111);
const sea = Color3.fromRGB(83, 163, 174);
const leaf = Color3.fromRGB(87, 139, 102);

function addWindowFrame(scene: Model): void {
    for (const side of [-1, 1]) {
        createPart(scene, `WindowFrame${side}`, new Vector3(0.34, 6.9, 0.36), new Vector3(side * 2.72, 1.78, 1.8), frame, Enum.PartType.Block);
        createPart(scene, `WindowTrim${side}`, new Vector3(0.08, 6.5, 0.1), new Vector3(side * 2.47, 1.78, 1.57), coral, Enum.PartType.Block);
    }
    createPart(scene, "WindowTop", new Vector3(5.78, 0.24, 0.38), new Vector3(0, 5.35, 1.8), frame, Enum.PartType.Block);
    createPart(scene, "WindowSill", new Vector3(5.78, 0.22, 0.4), new Vector3(0, -1.55, 1.72), frame, Enum.PartType.Block);
}

function addAwning(scene: Model): void {
    createPart(scene, "AwningHeader", new Vector3(2.8, 0.22, 0.56), new Vector3(1.68, 2.69, 1.2), coral, Enum.PartType.Block);
    for (let index = 0; index < 6; index += 1) {
        const x = 0.52 + index * 0.47;
        const stripe = index % 2 === 0 ? frame : Color3.fromRGB(235, 164, 144);
        createPart(scene, `AwningStripe${index}`, new Vector3(0.46, 0.52, 0.5), new Vector3(x, 2.38, 1.12), stripe, Enum.PartType.Block, new Vector3(math.rad(-5), 0, 0));
        createPart(scene, `AwningScallop${index}`, new Vector3(0.42, 0.17, 0.38), new Vector3(x, 2.12, 0.96), stripe);
    }
}

function addFoliage(scene: Model): void {
    for (const side of [-1, 1]) {
        const x = side * 2.53;
        createPart(scene, `VineStem${side}`, new Vector3(0.1, 2.2, 0.12), new Vector3(x, 0.06, 1.18), Color3.fromRGB(112, 131, 83), Enum.PartType.Block, new Vector3(0, 0, math.rad(side * -10)));
        for (let index = 0; index < 4; index += 1) {
            const y = -0.65 + index * 0.49;
            const color = index % 2 === 0 ? leaf : Color3.fromRGB(124, 164, 112);
            createPart(
                scene,
                `Leaf${side}_${index}`,
                new Vector3(0.44, 0.23, 0.12),
                new Vector3(x + side * (index % 2 === 0 ? -0.17 : 0.18), y, 0.93),
                color,
                Enum.PartType.Ball,
                new Vector3(0, 0, math.rad(side * (index % 2 === 0 ? 28 : -28))),
            );
        }
    }
}

export function createAtelier(parent: WorldModel): void {
    const scene = new Instance("Model");
    scene.Name = "RivieraAtelier";
    scene.Parent = parent;
    createPart(scene, "Backdrop", new Vector3(7.8, 8.8, 0.18), new Vector3(0, 1.35, 2.9), Color3.fromRGB(231, 219, 204), Enum.PartType.Block);
    createPart(scene, "RoseSky", new Vector3(7.6, 4.3, 0.1), new Vector3(0, 3.37, 2.72), Color3.fromRGB(239, 206, 198), Enum.PartType.Block);
    createPart(scene, "ApricotGlow", new Vector3(7.6, 1.3, 0.11), new Vector3(0, 1.58, 2.66), Color3.fromRGB(248, 222, 194), Enum.PartType.Block);
    createPart(scene, "Ocean", new Vector3(7.6, 1.8, 0.12), new Vector3(0, 0.12, 2.62), sea, Enum.PartType.Block);
    createPart(scene, "Horizon", new Vector3(7.6, 0.1, 0.1), new Vector3(0, 1.03, 2.52), Color3.fromRGB(255, 239, 214), Enum.PartType.Block);
    createPart(scene, "Sun", new Vector3(0.92, 0.92, 0.12), new Vector3(-1.78, 3.7, 2.48), Color3.fromRGB(252, 204, 143));
    addWindowFrame(scene);
    addAwning(scene);
    addFoliage(scene);
    createPart(scene, "StudioFloor", new Vector3(7.8, 0.18, 4.2), new Vector3(0, -1.82, 0.95), Color3.fromRGB(232, 222, 207), Enum.PartType.Block, Vector3.zero, Enum.Material.WoodPlanks);
    createVerticalCylinder(scene, "BrassDais", new Vector3(0.12, 1.75, 1.32), new Vector3(0, -1.66, 0.36), Color3.fromRGB(203, 157, 101), Enum.Material.Metal);
    createVerticalCylinder(scene, "LinenDais", new Vector3(0.11, 1.62, 1.22), new Vector3(0, -1.54, 0.36), Color3.fromRGB(244, 234, 215));
}
