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
    part.Size = size;
    part.Position = position;
    part.Color = color;
    part.Material = material;
    part.Transparency = transparency;
    if (shape !== undefined) {
        part.Shape = shape;
        if (shape === Enum.PartType.Cylinder) part.Orientation = new Vector3(0, 0, 90);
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
    for (let index = 0; index < 7; index += 1) {
        const side = index % 2 === 0 ? -1 : 1;
        const point = center.add(new Vector3(side * (0.34 + index * 0.2) * scale, index * 0.45 * scale, (index % 3 - 1) * 0.18));
        const leafSize = new Vector3(0.78, 0.2, 0.48).mul(scale);
        addLeaf(parent, `${name}Leaf${index + 1}`, point, leafSize, greens[index % greens.size()] ?? greens[0] ?? Color3.fromRGB(93, 137, 79), new Vector3(0, side * 24, side * (12 + index * 7)));
    }
}

function addShowcaseMossling(parent: Instance, position: Vector3): void {
    const terra = Color3.fromRGB(182, 101, 72);
    const stemColor = Color3.fromRGB(94, 137, 71);
    const faceColor = Color3.fromRGB(74, 58, 49);
    const potBase = makePart(parent, "MosslingShowcasePot", new Vector3(2.3, 0.22, 2.3), position, Color3.fromRGB(145, 77, 60), Enum.PartType.Cylinder);
    const pot = makePart(parent, "MosslingShowcaseCup", new Vector3(1.85, 1.2, 1.85), position.add(new Vector3(0, 0.65, 0)), terra, Enum.PartType.Cylinder);
    makePart(parent, "MosslingShowcaseRim", new Vector3(2.2, 0.24, 2.2), position.add(new Vector3(0, 1.15, 0)), Color3.fromRGB(218, 149, 105), Enum.PartType.Cylinder);
    makePart(parent, "MosslingShowcaseSoil", new Vector3(1.72, 0.12, 1.72), position.add(new Vector3(0, 1.24, 0)), Color3.fromRGB(84, 58, 42), Enum.PartType.Cylinder);
    potBase.CanQuery = false;
    pot.CanQuery = false;
    const bodyPoint = position.add(new Vector3(0, 2.0, 0));
    addLeaf(parent, "MosslingShowcaseBody", bodyPoint, new Vector3(1.05, 0.92, 0.82), Color3.fromRGB(126, 164, 93), new Vector3(0, 0, 0));
    makePart(parent, "MosslingShowcaseStem", new Vector3(0.2, 1.25, 0.2), position.add(new Vector3(0, 2.45, 0)), stemColor, Enum.PartType.Cylinder);
    addLeaf(parent, "MosslingShowcaseLeftLeaf", position.add(new Vector3(-0.65, 2.8, 0)), new Vector3(0.95, 0.24, 0.5), Color3.fromRGB(102, 151, 81), new Vector3(0, 0, -34));
    addLeaf(parent, "MosslingShowcaseRightLeaf", position.add(new Vector3(0.67, 2.95, 0)), new Vector3(0.95, 0.24, 0.5), Color3.fromRGB(147, 181, 105), new Vector3(0, 0, 34));
    addLeaf(parent, "MosslingShowcaseCrown", position.add(new Vector3(0, 3.15, 0)), new Vector3(0.82, 0.22, 0.52), Color3.fromRGB(176, 192, 112), new Vector3(0, 0, 90));
    for (const side of [-1, 1]) {
        addLeaf(parent, `MosslingShowcaseEye${side}`, bodyPoint.add(new Vector3(side * 0.18, 0.02, 0.42)), new Vector3(0.1, 0.12, 0.05), faceColor, new Vector3(0, 0, 0));
        addLeaf(parent, `MosslingShowcaseCheek${side}`, bodyPoint.add(new Vector3(side * 0.3, -0.16, 0.4)), new Vector3(0.14, 0.08, 0.04), Color3.fromRGB(220, 148, 119), new Vector3(0, 0, 0));
        addLeaf(parent, `MosslingShowcaseEyeSide${side}`, bodyPoint.add(new Vector3(0.43, 0.02, side * 0.18)), new Vector3(0.05, 0.12, 0.1), faceColor, new Vector3(0, 0, 0));
    }
}

function addWateringCan(parent: Instance, position: Vector3): void {
    const metal = Color3.fromRGB(120, 154, 136);
    makePart(parent, "WateringCanBody", new Vector3(1.25, 0.92, 1.05), position, metal, Enum.PartType.Ball, Enum.Material.Metal);
    makePart(parent, "WateringCanNeck", new Vector3(0.38, 0.55, 0.38), position.add(new Vector3(0.42, 0.42, -0.05)), metal, Enum.PartType.Cylinder, Enum.Material.Metal);
    makePart(parent, "WateringCanSpout", new Vector3(0.24, 1.1, 0.24), position.add(new Vector3(0.78, 0.56, -0.35)), metal, Enum.PartType.Cylinder, Enum.Material.Metal).Orientation = new Vector3(0, 0, 52);
    makePart(parent, "WateringCanHandle", new Vector3(0.18, 0.8, 0.18), position.add(new Vector3(-0.54, 0.6, 0.02)), Color3.fromRGB(94, 126, 110), Enum.PartType.Cylinder, Enum.Material.Metal);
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
    const sky = makePart(parent, "StorybookSky", new Vector3(92, 48, 0.8), new Vector3(0, 19, -17), Color3.fromRGB(201, 223, 210));
    sky.Material = Enum.Material.SmoothPlastic;
    makePart(parent, "DistantHillLeft", new Vector3(23, 8, 1), new Vector3(-17, 2.2, -15.8), Color3.fromRGB(151, 185, 133), Enum.PartType.Ball);
    makePart(parent, "DistantHillRight", new Vector3(25, 9, 1), new Vector3(19, 1.6, -15.6), Color3.fromRGB(168, 195, 143), Enum.PartType.Ball);
    makePart(parent, "GreenhouseBackWall", new Vector3(27, 15, 0.6), new Vector3(0, 8.2, -12.1), Color3.fromRGB(222, 211, 177), undefined, Enum.Material.Wood);
    makePart(parent, "GreenhouseGlass", new Vector3(23.5, 11.8, 0.12), new Vector3(0, 9.25, -11.73), Color3.fromRGB(164, 204, 206), undefined, Enum.Material.Glass, 0.66);
    for (const x of [-12.9, -7.8, -2.6, 2.6, 7.8, 12.9]) {
        makePart(parent, `WindowMullion${x}`, new Vector3(0.28, 14.2, 0.42), new Vector3(x, 8.9, -11.55), Color3.fromRGB(146, 104, 71), undefined, Enum.Material.Wood);
    }
    for (const y of [5.5, 9, 12.4, 15.4]) {
        makePart(parent, `WindowRail${y}`, new Vector3(26.5, 0.3, 0.48), new Vector3(0, y, -11.48), Color3.fromRGB(146, 104, 71), undefined, Enum.Material.Wood);
    }
    makeBeam(parent, "GreenhouseRoofLeft", new Vector3(-13.2, 15.2, -11.25), new Vector3(0, 19.4, -11.25), 0.5, Color3.fromRGB(138, 99, 69));
    makeBeam(parent, "GreenhouseRoofRight", new Vector3(13.2, 15.2, -11.25), new Vector3(0, 19.4, -11.25), 0.5, Color3.fromRGB(138, 99, 69));
    makePart(parent, "RoofRidge", new Vector3(0.45, 0.45, 8), new Vector3(0, 19.35, -7.3), Color3.fromRGB(138, 99, 69), undefined, Enum.Material.Wood);
    makePart(parent, "WindowSill", new Vector3(17, 0.5, 2.1), new Vector3(0, 5.6, -9.9), Color3.fromRGB(132, 91, 63), undefined, Enum.Material.Wood);
    addWindowFoliage(parent, new Vector3(10, 6.9, -8.9), 1.15, "FernRight");
    addWindowFoliage(parent, new Vector3(-11, 6.8, -8.8), 1.05, "FernLeft");
    addWindowFoliage(parent, new Vector3(12.5, 0.4, -4), 2.2, "FernTallRight");
    addWindowFoliage(parent, new Vector3(-12.5, 0.5, -4.5), 2.1, "FernTallLeft");
    addShowcaseMossling(parent, new Vector3(-6.2, 5.9, -9.35));
    addWateringCan(parent, new Vector3(-7.6, 2.95, 0.4));
    makePart(parent, "SeedPacket", new Vector3(1.2, 0.14, 1.6), new Vector3(7.7, 2.62, -0.15), Color3.fromRGB(230, 208, 149), undefined, Enum.Material.Fabric).Orientation = new Vector3(-8, 0, 14);
    makePart(parent, "SeedPacketLabel", new Vector3(0.65, 0.05, 0.66), new Vector3(7.7, 2.72, -0.15), Color3.fromRGB(132, 160, 97), Enum.PartType.Ball);
}
