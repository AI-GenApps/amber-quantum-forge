import type { PlotCenter } from "../shared/plot-layout";

const flowerColors = [
    Color3.fromRGB(241, 191, 95),
    Color3.fromRGB(225, 153, 143),
    Color3.fromRGB(194, 181, 226),
    Color3.fromRGB(224, 221, 179),
];

function makePart(parent: Instance, name: string, size: Vector3, position: Vector3, color: Color3, material: Enum.Material, shape?: Enum.PartType): Part {
    const part = new Instance("Part");
    part.Name = name;
    part.Anchored = true;
    part.CanCollide = false;
    part.CanTouch = false;
    part.CanQuery = false;
    part.Size = size;
    part.Position = position;
    part.Color = color;
    part.Material = material;
    if (shape !== undefined) part.Shape = shape;
    part.Parent = parent;
    return part;
}

function addFlower(parent: Instance, center: PlotCenter, slot: number, xOffset: number, zOffset: number, name: string): void {
    const petalColor = flowerColors[slot % flowerColors.size()] ?? flowerColors[0] ?? Color3.fromRGB(241, 191, 95);
    const points = [
        { x: -0.35, z: 0 },
        { x: 0.35, z: 0 },
        { x: 0, z: -0.35 },
        { x: 0, z: 0.35 },
    ];
    points.forEach((point, index) => {
        makePart(parent, `${name}Petal${index}`, new Vector3(0.72, 0.3, 0.72), new Vector3(center.x + xOffset + point.x, 0.62, center.z + zOffset + point.z), petalColor, Enum.Material.SmoothPlastic, Enum.PartType.Ball);
    });
    makePart(parent, `${name}Heart`, new Vector3(0.38, 0.34, 0.38), new Vector3(center.x + xOffset, 0.69, center.z + zOffset), Color3.fromRGB(250, 218, 112), Enum.Material.SmoothPlastic, Enum.PartType.Ball);
}

function addPlanter(parent: Instance, center: PlotCenter, side: number): void {
    const x = center.x + side * 8;
    makePart(parent, `PlanterBox${side}`, new Vector3(2.6, 0.62, 4), new Vector3(x, 0.42, center.z), Color3.fromRGB(165, 109, 76), Enum.Material.WoodPlanks);
    makePart(parent, `PlanterSoil${side}`, new Vector3(2.3, 0.12, 3.6), new Vector3(x, 0.8, center.z), Color3.fromRGB(75, 54, 42), Enum.Material.Ground);
    for (let index = 0; index < 3; index += 1) {
        const leafColor = index % 2 === 0 ? Color3.fromRGB(93, 136, 77) : Color3.fromRGB(119, 152, 91);
        makePart(parent, `PlanterLeaf${side}_${index}`, new Vector3(0.82, 1.15, 0.72), new Vector3(x, 1.22, center.z - 1.2 + index * 1.2), leafColor, Enum.Material.Grass, Enum.PartType.Ball);
    }
}

export function createGardenScenery(folder: Folder, center: PlotCenter, slot: number): void {
    if (folder.GetChildren().size() > 0) return;
    const railColor = Color3.fromRGB(164, 119, 82);
    makePart(folder, "FrontPicketRail", new Vector3(19, 0.24, 0.26), new Vector3(center.x, 0.38, center.z + 9.5), railColor, Enum.Material.Wood);
    makePart(folder, "BackPicketRail", new Vector3(19, 0.24, 0.26), new Vector3(center.x, 0.38, center.z - 9.5), railColor, Enum.Material.Wood);
    makePart(folder, "LeftPicketRail", new Vector3(0.26, 0.24, 18), new Vector3(center.x - 9.5, 0.38, center.z), railColor, Enum.Material.Wood);
    makePart(folder, "RightPicketRail", new Vector3(0.26, 0.24, 18), new Vector3(center.x + 9.5, 0.38, center.z), railColor, Enum.Material.Wood);
    for (const side of [-1, 1]) {
        for (const depth of [-1, 1]) {
            makePart(folder, `CornerPicket${side}_${depth}`, new Vector3(0.46, 1, 0.46), new Vector3(center.x + side * 9.5, 0.74, center.z + depth * 9.5), Color3.fromRGB(192, 151, 105), Enum.Material.Wood);
        }
        addPlanter(folder, center, side);
    }
    addFlower(folder, center, slot, -8.3, -7.2, "BloomBedA");
    addFlower(folder, center, slot + 1, -8.3, 7.2, "BloomBedB");
    addFlower(folder, center, slot + 2, 8.3, -7.2, "BloomBedC");
    for (let index = 0; index < 3; index += 1) {
        const xOffset = -3.6 + index * 2.6;
        makePart(folder, `SteppingStone${index}`, new Vector3(2.2, 0.18, 1.4), new Vector3(center.x + xOffset, 0.24, center.z + 8.1), Color3.fromRGB(172, 166, 144), Enum.Material.Slate);
    }
    makePart(folder, "LanternPost", new Vector3(0.28, 1.6, 0.28), new Vector3(center.x + 8.2, 1.05, center.z - 8.2), Color3.fromRGB(143, 102, 72), Enum.Material.Wood);
    makePart(folder, "LanternGlow", new Vector3(0.88, 0.88, 0.88), new Vector3(center.x + 8.2, 2.08, center.z - 8.2), Color3.fromRGB(246, 190, 91), Enum.Material.Neon, Enum.PartType.Ball);
}

export function clearGardenScenery(folder: Folder): void {
    folder.GetChildren().forEach((child) => child.Destroy());
}
