import { POT_LAYOUT } from "../shared/game-rules";
import { buildGreenhouseDetails, configureGardenLighting } from "./greenhouse-details";

const potStyles = [
    { body: Color3.fromRGB(153, 116, 91), rim: Color3.fromRGB(197, 163, 126), paint: Color3.fromRGB(231, 202, 143), shadow: Color3.fromRGB(105, 79, 67) },
    { body: Color3.fromRGB(191, 138, 73), rim: Color3.fromRGB(225, 183, 105), paint: Color3.fromRGB(246, 223, 156), shadow: Color3.fromRGB(132, 91, 54) },
    { body: Color3.fromRGB(143, 160, 135), rim: Color3.fromRGB(189, 199, 165), paint: Color3.fromRGB(231, 222, 179), shadow: Color3.fromRGB(83, 107, 88) },
    { body: Color3.fromRGB(183, 111, 111), rim: Color3.fromRGB(220, 154, 139), paint: Color3.fromRGB(249, 211, 164), shadow: Color3.fromRGB(128, 75, 79) },
    { body: Color3.fromRGB(133, 151, 159), rim: Color3.fromRGB(174, 194, 192), paint: Color3.fromRGB(234, 214, 159), shadow: Color3.fromRGB(78, 103, 112) },
    { body: Color3.fromRGB(172, 136, 167), rim: Color3.fromRGB(210, 173, 191), paint: Color3.fromRGB(241, 214, 150), shadow: Color3.fromRGB(111, 84, 113) },
];

function makePart(
    parent: Instance,
    name: string,
    size: Vector3,
    position: Vector3,
    color: Color3,
    shape: Enum.PartType | undefined = undefined,
    material: Enum.Material = Enum.Material.SmoothPlastic,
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
    if (shape !== undefined) {
        part.Shape = shape;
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

function makeCylinder(parent: Instance, name: string, diameter: number, height: number, point: Vector3, color: Color3): Part {
    return makePart(parent, name, new Vector3(diameter, height, diameter), point, color, Enum.PartType.Cylinder);
}

function addPebbles(parent: Instance, center: Vector3, potIndex: number): void {
    const pebbleColors = [Color3.fromRGB(188, 163, 125), Color3.fromRGB(220, 198, 155), Color3.fromRGB(145, 128, 105)];
    for (let index = 0; index < 11; index += 1) {
        const angle = (math.pi * 2 * index) / 11 + potIndex * 0.17;
        const radius = index % 2 === 0 ? 1.02 : 1.22;
        const point = new Vector3(center.X + math.cos(angle) * radius, center.Y + 0.06, center.Z + math.sin(angle) * radius);
        const size = 0.12 + (index % 3) * 0.035;
        const pebble = makePart(
            parent,
            `SoilPebble${potIndex}_${index + 1}`,
            new Vector3(size * 1.3, size, size),
            point,
            pebbleColors[(index + potIndex) % pebbleColors.size()] ?? pebbleColors[0] ?? Color3.fromRGB(188, 163, 125),
            Enum.PartType.Ball,
        );
        pebble.Orientation = new Vector3(0, index * 19, index * 7);
    }
}

function addScallopedRim(parent: Instance, center: Vector3, index: number, paint: Color3): void {
    for (let scallop = 0; scallop < 12; scallop += 1) {
        const angle = (math.pi * 2 * scallop) / 12;
        const point = center.add(new Vector3(math.cos(angle) * 1.78, 4.13, math.sin(angle) * 1.78));
        const color = scallop % 3 === 0 ? paint : Color3.fromRGB(246, 224, 180);
        const size = scallop % 2 === index % 2 ? 0.42 : 0.36;
        makePart(parent, `Pot${index}Scallop${scallop + 1}`, new Vector3(size, 0.16, size), point, color, Enum.PartType.Ball);
    }
}

function addPaintedBloom(parent: Instance, index: number, center: Vector3, paint: Color3): void {
    const front = center.add(new Vector3(0, 3.49, 1.63));
    makePart(parent, `Pot${index}PaintBloomCenter`, new Vector3(0.28, 0.28, 0.1), front, paint, Enum.PartType.Ball);
    for (const side of [-1, 1]) {
        makePart(
            parent,
            `Pot${index}PaintLeaf${side}`,
            new Vector3(0.42, 0.14, 0.12),
            front.add(new Vector3(side * 0.34, -0.22, 0)),
            Color3.fromRGB(100, 132, 83),
            Enum.PartType.Ball,
        ).Orientation = new Vector3(0, 0, side * -22);
    }
}

function addPot(parent: Instance, index: number, point: { x: number; z: number }): void {
    const potModel = new Instance("Model");
    potModel.Name = `Pot${index}`;
    potModel.Parent = parent;
    const base = new Vector3(point.x, 0, point.z);
    const style = potStyles[index - 1] ?? potStyles[0];
    const potCenter = new Vector3(point.x, 0, point.z);
    makeCylinder(potModel, "Saucer", 3.8, 0.28, base.add(new Vector3(0, 2.66, 0)), style?.shadow ?? Color3.fromRGB(105, 79, 67));
    makeCylinder(potModel, "PotFoot", 2.7, 0.22, base.add(new Vector3(0, 2.82, 0)), style?.shadow ?? Color3.fromRGB(105, 79, 67));
    makeCylinder(potModel, "PotBody", 3.2, 1.45, base.add(new Vector3(0, 3.45, 0)), style?.body ?? Color3.fromRGB(153, 116, 91));
    makeCylinder(potModel, "PotBandLower", 3.32, 0.12, base.add(new Vector3(0, 3.02, 0)), style?.rim ?? Color3.fromRGB(197, 163, 126));
    makeCylinder(potModel, "PotBandUpper", 3.34, 0.11, base.add(new Vector3(0, 3.89, 0)), style?.rim ?? Color3.fromRGB(197, 163, 126));
    const rim = makeCylinder(potModel, "PotRim", 3.72, 0.33, base.add(new Vector3(0, 4.12, 0)), style?.rim ?? Color3.fromRGB(197, 163, 126));
    rim.CanQuery = true;
    makeCylinder(potModel, "PotRimInner", 3.08, 0.08, base.add(new Vector3(0, 4.25, 0)), style?.shadow ?? Color3.fromRGB(105, 79, 67));
    makeCylinder(potModel, "PotSoil", 2.86, 0.2, base.add(new Vector3(0, 4.24, 0)), Color3.fromRGB(66, 48, 39));
    addScallopedRim(potModel, potCenter, index, style?.body ?? Color3.fromRGB(153, 116, 91));
    addPaintedBloom(potModel, index, potCenter, style?.paint ?? Color3.fromRGB(231, 202, 143));
    addPebbles(potModel, base.add(new Vector3(0, 4.3, 0)), index);
    const click = new Instance("ClickDetector");
    click.Name = "PotTap";
    click.MaxActivationDistance = 100;
    click.Parent = rim;
}

function buildSlattedTable(parent: Instance): void {
    makePart(parent, "BenchFrame", new Vector3(18.5, 0.58, 12.7), new Vector3(0, 2.05, 0), Color3.fromRGB(118, 79, 55), undefined, Enum.Material.Wood);
    const plankColors = [Color3.fromRGB(174, 126, 83), Color3.fromRGB(185, 137, 91), Color3.fromRGB(165, 117, 79)];
    for (let index = 0; index < 11; index += 1) {
        const z = -5.5 + index * 1.1;
        const plank = makePart(
            parent,
            `TablePlank${index + 1}`,
            new Vector3(19, 0.34, 1.03),
            new Vector3(0, 2.48, z),
            plankColors[index % plankColors.size()] ?? plankColors[0] ?? Color3.fromRGB(174, 126, 83),
            undefined,
            Enum.Material.WoodPlanks,
        );
        plank.CanCollide = true;
        for (const side of [-1, 1]) {
            makePart(
                parent,
                `TableNail${index + 1}_${side}`,
                new Vector3(0.09, 0.06, 0.09),
                new Vector3(side * 8.7, 2.67, z),
                Color3.fromRGB(92, 74, 59),
                Enum.PartType.Ball,
                Enum.Material.Metal,
            );
        }
    }
    makePart(parent, "BenchApron", new Vector3(18.6, 1.1, 0.5), new Vector3(0, 1.15, 6.1), Color3.fromRGB(122, 82, 60), undefined, Enum.Material.Wood);
    for (const x of [-8.2, 8.2]) {
        for (const z of [-5.35, 5.35]) {
            const leg = makePart(parent, `BenchLeg${x}_${z}`, new Vector3(0.8, 3.1, 0.8), new Vector3(x, 0.2, z), Color3.fromRGB(121, 80, 58), undefined, Enum.Material.Wood);
            leg.CanCollide = true;
        }
    }
}

export function buildTerrarium(): void {
    const workspace = game.GetService("Workspace");
    workspace.FindFirstChild("PocketBiomeTerrarium")?.Destroy();
    const terrarium = new Instance("Folder");
    terrarium.Name = "PocketBiomeTerrarium";
    terrarium.Parent = workspace;
    configureGardenLighting();
    buildGreenhouseDetails(terrarium);
    const floor = makePart(terrarium, "GreenhouseFloor", new Vector3(72, 1, 72), new Vector3(0, -0.5, 0), Color3.fromRGB(123, 99, 75), undefined, Enum.Material.WoodPlanks);
    floor.CanCollide = true;
    buildSlattedTable(terrarium);
    const potFolder = new Instance("Folder");
    potFolder.Name = "InteractivePots";
    potFolder.Parent = terrarium;
    POT_LAYOUT.forEach((point, offset) => addPot(potFolder, offset + 1, point));
    const spawn = new Instance("SpawnLocation");
    spawn.Name = "GardenSpawn";
    spawn.Anchored = true;
    spawn.CanCollide = false;
    spawn.Transparency = 1;
    spawn.Duration = 0;
    spawn.Size = new Vector3(4, 1, 4);
    spawn.Position = new Vector3(0, 0.5, 18);
    spawn.Neutral = true;
    spawn.Parent = terrarium;
}
