import { POT_LAYOUT } from "../shared/game-rules";
import { buildGreenhouseDetails, configureGardenLighting } from "./greenhouse-details";

const potColors = [
    Color3.fromRGB(190, 105, 75),
    Color3.fromRGB(176, 96, 70),
    Color3.fromRGB(200, 119, 82),
    Color3.fromRGB(183, 102, 73),
    Color3.fromRGB(194, 111, 79),
    Color3.fromRGB(177, 98, 73),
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
    part.Size = size;
    part.Position = position;
    part.Color = color;
    part.Material = material;
    if (shape !== undefined) {
        part.Shape = shape;
        if (shape === Enum.PartType.Cylinder) {
            part.Size = new Vector3(size.Y, size.X, size.Z);
            part.Orientation = new Vector3(0, 0, 90);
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
    for (let index = 0; index < 9; index += 1) {
        const angle = (math.pi * 2 * index) / 9 + potIndex * 0.17;
        const radius = index % 2 === 0 ? 1.05 : 1.2;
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

function addPot(parent: Instance, index: number, point: { x: number; z: number }): void {
    const potModel = new Instance("Model");
    potModel.Name = `Pot${index}`;
    potModel.Parent = parent;
    const base = new Vector3(point.x, 0, point.z);
    const bodyColor = potColors[index - 1] ?? Color3.fromRGB(188, 105, 76);
    const shadowColor = Color3.fromRGB(132, 72, 57);
    makeCylinder(potModel, "Saucer", 3.8, 0.28, base.add(new Vector3(0, 2.66, 0)), Color3.fromRGB(149, 82, 61));
    makeCylinder(potModel, "PotFoot", 2.7, 0.22, base.add(new Vector3(0, 2.82, 0)), shadowColor);
    makeCylinder(potModel, "PotBody", 3.2, 1.45, base.add(new Vector3(0, 3.45, 0)), bodyColor);
    makeCylinder(potModel, "PotBandLower", 3.32, 0.12, base.add(new Vector3(0, 3.02, 0)), Color3.fromRGB(211, 143, 100));
    makeCylinder(potModel, "PotBandUpper", 3.34, 0.11, base.add(new Vector3(0, 3.89, 0)), Color3.fromRGB(211, 143, 100));
    const rim = makeCylinder(potModel, "PotRim", 3.72, 0.33, base.add(new Vector3(0, 4.12, 0)), Color3.fromRGB(218, 151, 107));
    rim.CanQuery = true;
    makeCylinder(potModel, "PotRimInner", 3.08, 0.08, base.add(new Vector3(0, 4.25, 0)), Color3.fromRGB(151, 79, 59));
    makeCylinder(potModel, "PotSoil", 2.86, 0.2, base.add(new Vector3(0, 4.24, 0)), Color3.fromRGB(82, 57, 42));
    addPebbles(potModel, base.add(new Vector3(0, 4.3, 0)), index);
    const click = new Instance("ClickDetector");
    click.Name = "PotTap";
    click.MaxActivationDistance = 100;
    click.Parent = rim;
}

export function buildTerrarium(): void {
    const workspace = game.GetService("Workspace");
    const previous = workspace.FindFirstChild("PocketBiomeTerrarium");
    previous?.Destroy();
    const terrarium = new Instance("Folder");
    terrarium.Name = "PocketBiomeTerrarium";
    terrarium.Parent = workspace;
    configureGardenLighting();
    buildGreenhouseDetails(terrarium);
    const ground = makePart(
        terrarium,
        "GardenFloor",
        new Vector3(84, 1, 84),
        new Vector3(0, -0.5, 0),
        Color3.fromRGB(174, 193, 139),
        undefined,
        Enum.Material.Grass,
    );
    ground.CanCollide = true;
    const benchTop = makePart(
        terrarium,
        "PottingBench",
        new Vector3(19, 1.05, 13.5),
        new Vector3(0, 2, 0),
        Color3.fromRGB(153, 104, 73),
        undefined,
        Enum.Material.Wood,
    );
    benchTop.CanCollide = true;
    makePart(terrarium, "BenchApron", new Vector3(18.6, 1.1, 0.5), new Vector3(0, 1.15, 6.1), Color3.fromRGB(122, 82, 60), undefined, Enum.Material.Wood);
    for (const x of [-8.2, 8.2]) {
        for (const z of [-5.35, 5.35]) {
            const leg = makePart(terrarium, `BenchLeg${x}_${z}`, new Vector3(0.8, 3.1, 0.8), new Vector3(x, 0.2, z), Color3.fromRGB(121, 80, 58), undefined, Enum.Material.Wood);
            leg.CanCollide = true;
        }
    }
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
