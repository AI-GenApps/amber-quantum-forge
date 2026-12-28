function makePart(
    parent: Instance,
    name: string,
    size: Vector3,
    position: Vector3,
    color: Color3,
    shape: Enum.PartType | undefined = undefined,
    material: Enum.Material = Enum.Material.SmoothPlastic,
    transparency = 0,
): Part {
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
    part.Transparency = transparency;
    if (shape !== undefined) {
        part.Shape = shape === Enum.PartType.Ball ? Enum.PartType.Block : shape;
        if (shape === Enum.PartType.Cylinder) {
            part.Size = new Vector3(size.Y, size.X, size.Z);
            part.Orientation = new Vector3(0, 0, 90);
        } else if (shape === Enum.PartType.Ball) {
            const mesh = new Instance("SpecialMesh");
            mesh.MeshType = Enum.MeshType.Sphere;
            mesh.Parent = part;
        }
    }
    part.Parent = parent;
    return part;
}

function makeBeam(parent: Instance, name: string, from: Vector3, to: Vector3, thickness: number, color: Color3): void {
    const midpoint = from.add(to).div(2);
    const beam = makePart(parent, name, new Vector3(thickness, from.sub(to).Magnitude, thickness), midpoint, color, undefined, Enum.Material.Wood);
    beam.CFrame = CFrame.lookAt(midpoint, to).mul(CFrame.Angles(-math.pi / 2, 0, 0));
}

function addLeaf(parent: Instance, name: string, point: Vector3, size: Vector3, color: Color3, rotation: Vector3): Part {
    const leaf = makePart(parent, name, size, point, color, Enum.PartType.Ball, Enum.Material.SmoothPlastic);
    leaf.Orientation = rotation;
    return leaf;
}

function addWindowFoliage(parent: Instance, center: Vector3, scale: number, name: string): void {
    const greens = [Color3.fromRGB(93, 137, 79), Color3.fromRGB(124, 160, 94), Color3.fromRGB(160, 177, 103)];
    const floorPlant = center.Y < 1;
    const potY = floorPlant ? 0.16 : center.Y - 0.98;
    const potBase = new Vector3(center.X, potY, center.Z);
    makePart(parent, `${name}Saucer`, new Vector3(2.1 * scale, 0.18, 1.8 * scale), potBase, Color3.fromRGB(143, 79, 60), Enum.PartType.Cylinder);
    makePart(parent, `${name}Pot`, new Vector3(1.62 * scale, 0.82 * scale, 1.62 * scale), potBase.add(new Vector3(0, 0.47 * scale, 0)), Color3.fromRGB(178, 101, 75), Enum.PartType.Cylinder);
    makePart(parent, `${name}Rim`, new Vector3(1.85 * scale, 0.17 * scale, 1.85 * scale), potBase.add(new Vector3(0, 0.92 * scale, 0)), Color3.fromRGB(211, 145, 103), Enum.PartType.Cylinder);
    makePart(parent, `${name}Soil`, new Vector3(1.46 * scale, 0.1, 1.46 * scale), potBase.add(new Vector3(0, 0.99 * scale, 0)), Color3.fromRGB(82, 58, 43), Enum.PartType.Cylinder);
    const rootY = potY + 1.06 * scale;
    const trunkHeight = 1.7 * scale;
    makePart(
        parent,
        `${name}Stem`,
        new Vector3(0.14 * scale, trunkHeight, 0.14 * scale),
        new Vector3(center.X, rootY + trunkHeight / 2, center.Z),
        Color3.fromRGB(94, 129, 71),
        Enum.PartType.Cylinder,
    );
    for (let index = 0; index < 8; index += 1) {
        const side = index % 2 === 0 ? -1 : 1;
        const rise = (0.38 + (index % 4) * 0.38) * scale;
        const reach = (0.48 + math.floor(index / 2) * 0.12) * scale;
        const point = new Vector3(center.X + side * reach, rootY + rise + 0.6 * scale, center.Z + (index % 3 - 1) * 0.22 * scale);
        const branch = makePart(
            parent,
            `${name}Branch${index + 1}`,
            new Vector3(0.09 * scale, reach * 1.5, 0.09 * scale),
            new Vector3(center.X + side * reach * 0.38, rootY + rise * 0.62 + 0.34 * scale, center.Z),
            Color3.fromRGB(94, 129, 71),
            Enum.PartType.Cylinder,
        );
        branch.Orientation = new Vector3(0, 0, 90 + side * 32);
        const leafSize = new Vector3(0.98, 0.18, 0.42).mul(scale);
        addLeaf(
            parent,
            `${name}Leaf${index + 1}`,
            point,
            leafSize,
            greens[index % greens.size()] ?? greens[0] ?? Color3.fromRGB(93, 137, 79),
            new Vector3(0, side * 18, side * (22 + index * 5)),
        );
    }
}

function addWateringCan(parent: Instance, position: Vector3): void {
    const metal = Color3.fromRGB(120, 154, 136);
    makePart(parent, "WateringCanBody", new Vector3(1.25, 0.92, 1.05), position, metal, Enum.PartType.Ball, Enum.Material.Metal);
    makePart(parent, "WateringCanNeck", new Vector3(0.38, 0.55, 0.38), position.add(new Vector3(0.42, 0.42, -0.05)), metal, Enum.PartType.Cylinder, Enum.Material.Metal);
    makePart(parent, "WateringCanSpout", new Vector3(0.24, 1.1, 0.24), position.add(new Vector3(0.78, 0.56, -0.35)), metal, Enum.PartType.Cylinder, Enum.Material.Metal).Orientation = new Vector3(0, 0, 52);
    makePart(parent, "WateringCanHandle", new Vector3(0.18, 0.8, 0.18), position.add(new Vector3(-0.54, 0.6, 0.02)), Color3.fromRGB(94, 126, 110), Enum.PartType.Cylinder, Enum.Material.Metal);
}

function addHangingVine(parent: Instance, name: string, start: Vector3, length: number, side: number): void {
    const stemColor = Color3.fromRGB(80, 123, 75);
    const leafColors = [Color3.fromRGB(94, 143, 79), Color3.fromRGB(132, 165, 92), Color3.fromRGB(161, 181, 110)];
    for (let index = 0; index < 6; index += 1) {
        const progress = (index + 1) / 6;
        const point = start.add(new Vector3(math.sin(progress * math.pi * 1.5) * 0.35, -length * progress, 0));
        const previous = index === 0 ? start : start.add(new Vector3(math.sin((index / 6) * math.pi * 1.5) * 0.35, -length * (index / 6), 0));
        const branch = makePart(parent, `${name}Stem${index + 1}`, new Vector3(0.09, previous.sub(point).Magnitude + 0.08, 0.09), previous.add(point).div(2), stemColor, Enum.PartType.Cylinder);
        branch.CFrame = CFrame.lookAt(branch.Position, point).mul(CFrame.Angles(-math.pi / 2, 0, 0));
        const leaf = addLeaf(
            parent,
            `${name}Leaf${index + 1}`,
            point.add(new Vector3(side * 0.25, 0.08, 0.06)),
            new Vector3(0.78, 0.2, 0.4),
            leafColors[index % leafColors.size()] ?? leafColors[0] ?? Color3.fromRGB(94, 143, 79),
            new Vector3(0, 0, side * (28 + index * 4)),
        );
        leaf.CanQuery = false;
    }
}

function addWindowBoxes(parent: Instance): void {
    const box = Color3.fromRGB(184, 119, 77);
    const flowerColors = [Color3.fromRGB(241, 190, 94), Color3.fromRGB(223, 141, 144), Color3.fromRGB(179, 166, 218)];
    for (const x of [-4, 0, 4]) {
        const planter = new Vector3(x, 5.9, -8.95);
        makePart(parent, `WindowPlanter${x}`, new Vector3(3.1, 0.68, 1.15), planter, box, Enum.PartType.Block, Enum.Material.Wood);
        for (let bloom = 0; bloom < 3; bloom += 1) {
            const flower = new Vector3(x - 0.75 + bloom * 0.75, 6.62 + (bloom % 2) * 0.12, -8.95);
            const center = makePart(parent, `WindowFlowerCenter${x}_${bloom}`, new Vector3(0.2, 0.2, 0.2), flower, Color3.fromRGB(116, 82, 54), Enum.PartType.Ball);
            for (let petal = 0; petal < 5; petal += 1) {
                const angle = (math.pi * 2 * petal) / 5;
                makePart(
                    parent,
                    `WindowFlowerPetal${x}_${bloom}_${petal}`,
                    new Vector3(0.24, 0.12, 0.24),
                    flower.add(new Vector3(math.cos(angle) * 0.17, math.sin(angle) * 0.13, 0)),
                    flowerColors[(bloom + petal) % flowerColors.size()] ?? flowerColors[0] ?? Color3.fromRGB(241, 190, 94),
                    Enum.PartType.Ball,
                );
            }
            center.CanQuery = false;
        }
    }
}

export function configureGardenLighting(): void {
    const lighting = game.GetService("Lighting");
    lighting.ClockTime = 9.2;
    lighting.Brightness = 2.4;
    lighting.GlobalShadows = true;
    lighting.ShadowSoftness = 0.68;
    lighting.EnvironmentDiffuseScale = 0.72;
    lighting.EnvironmentSpecularScale = 0.35;
    lighting.Ambient = Color3.fromRGB(171, 185, 153);
    lighting.OutdoorAmbient = Color3.fromRGB(194, 207, 179);
    lighting.FogColor = Color3.fromRGB(217, 229, 203);
    lighting.FogStart = 70;
    lighting.FogEnd = 220;
    const oldAtmosphere = lighting.FindFirstChildOfClass("Atmosphere");
    oldAtmosphere?.Destroy();
    const atmosphere = new Instance("Atmosphere");
    atmosphere.Color = Color3.fromRGB(210, 227, 204);
    atmosphere.Decay = Color3.fromRGB(193, 162, 126);
    atmosphere.Density = 0.22;
    atmosphere.Offset = 0.08;
    atmosphere.Glare = 0.15;
    atmosphere.Haze = 0.6;
    atmosphere.Parent = lighting;
}

export function buildGreenhouseDetails(parent: Instance): void {
    const sky = makePart(parent, "StorybookSky", new Vector3(42, 30, 0.8), new Vector3(0, 15, -17), Color3.fromRGB(205, 224, 213));
    sky.Material = Enum.Material.SmoothPlastic;
    makePart(parent, "GreenhouseGlass", new Vector3(34, 12.4, 0.12), new Vector3(0, 9.25, -11.73), Color3.fromRGB(164, 204, 206), undefined, Enum.Material.Glass, 0.5);
    for (const x of [-17, -11.3, -5.7, 0, 5.7, 11.3, 17]) {
        makePart(parent, `WindowMullion${x}`, new Vector3(0.28, 14.2, 0.42), new Vector3(x, 8.9, -11.55), Color3.fromRGB(146, 104, 71), undefined, Enum.Material.Wood);
    }
    for (const y of [5.5, 9, 12.4, 15.4]) {
        makePart(parent, `WindowRail${y}`, new Vector3(36, 0.3, 0.48), new Vector3(0, y, -11.48), Color3.fromRGB(146, 104, 71), undefined, Enum.Material.Wood);
    }
    makeBeam(parent, "GreenhouseRoofLeft", new Vector3(-17.5, 15.2, -11.25), new Vector3(0, 19.4, -11.25), 0.5, Color3.fromRGB(138, 99, 69));
    makeBeam(parent, "GreenhouseRoofRight", new Vector3(17.5, 15.2, -11.25), new Vector3(0, 19.4, -11.25), 0.5, Color3.fromRGB(138, 99, 69));
    makePart(parent, "RoofRidge", new Vector3(0.45, 0.45, 8), new Vector3(0, 19.35, -7.3), Color3.fromRGB(138, 99, 69), undefined, Enum.Material.Wood);
    makePart(parent, "WindowSill", new Vector3(27, 0.5, 2.1), new Vector3(0, 5.6, -9.9), Color3.fromRGB(132, 91, 63), undefined, Enum.Material.Wood);
    for (const x of [-18.5, 18.5]) {
        makePart(parent, `GreenhouseSidePost${x}`, new Vector3(0.62, 15.5, 0.62), new Vector3(x, 8.3, -8.8), Color3.fromRGB(128, 91, 67), undefined, Enum.Material.Wood);
    }
    for (const x of [-15.5, -7.5, 7.5, 15.5]) {
        const side = x < 0 ? -1 : 1;
        addHangingVine(parent, `Vine${x}`, new Vector3(x, 16.6, -8.9), math.abs(x) > 12 ? 5.3 : 3.8, side);
    }
    addWindowFoliage(parent, new Vector3(10, 6.9, -8.9), 1.15, "FernRight");
    addWindowFoliage(parent, new Vector3(-11, 6.8, -8.8), 1.05, "FernLeft");
    addWindowFoliage(parent, new Vector3(16, 7.2, -8.8), 1.25, "FernOuterRight");
    addWindowFoliage(parent, new Vector3(-16, 7.2, -8.8), 1.25, "FernOuterLeft");
    addWindowFoliage(parent, new Vector3(12.5, 0.4, -4), 2.2, "FernTallRight");
    addWindowFoliage(parent, new Vector3(-12.5, 0.5, -4.5), 2.1, "FernTallLeft");
    addWindowBoxes(parent);
    addWateringCan(parent, new Vector3(-7.6, 2.95, 0.4));
    makePart(parent, "SeedPacket", new Vector3(1.2, 0.14, 1.6), new Vector3(7.7, 2.62, -0.15), Color3.fromRGB(230, 208, 149), undefined, Enum.Material.Fabric).Orientation = new Vector3(-8, 0, 14);
    makePart(parent, "SeedPacketLabel", new Vector3(0.65, 0.05, 0.66), new Vector3(7.7, 2.72, -0.15), Color3.fromRGB(132, 160, 97), Enum.PartType.Ball);
}
