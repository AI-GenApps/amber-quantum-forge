import { buildGreenhouseDetails, configureGardenLighting } from "./greenhouse-details";

function makePart(
    parent: Instance,
    name: string,
    size: Vector3,
    position: Vector3,
    color: Color3,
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
    part.Parent = parent;
    return part;
}

function buildSlattedTable(parent: Instance): void {
    makePart(parent, "BenchFrame", new Vector3(18.5, 0.58, 12.7), new Vector3(0, 2.05, 0), Color3.fromRGB(118, 79, 55), Enum.Material.Wood);
    const plankColors = [Color3.fromRGB(174, 126, 83), Color3.fromRGB(185, 137, 91), Color3.fromRGB(165, 117, 79)];
    for (let index = 0; index < 11; index += 1) {
        const z = -5.5 + index * 1.1;
        const plank = makePart(
            parent,
            `TablePlank${index + 1}`,
            new Vector3(19, 0.34, 1.03),
            new Vector3(0, 2.48, z),
            plankColors[index % plankColors.size()] ?? Color3.fromRGB(174, 126, 83),
            Enum.Material.WoodPlanks,
        );
        plank.CanCollide = true;
        for (const side of [-1, 1]) {
            makePart(parent, `TableNail${index + 1}_${side}`, new Vector3(0.09, 0.06, 0.09), new Vector3(side * 8.7, 2.67, z), Color3.fromRGB(92, 74, 59), Enum.Material.Metal);
        }
    }
    makePart(parent, "BenchApron", new Vector3(18.6, 1.1, 0.5), new Vector3(0, 1.15, 6.1), Color3.fromRGB(122, 82, 60), Enum.Material.Wood);
    for (const x of [-8.2, 8.2]) {
        for (const z of [-5.35, 5.35]) {
            const leg = makePart(parent, `BenchLeg${x}_${z}`, new Vector3(0.8, 3.1, 0.8), new Vector3(x, 0.2, z), Color3.fromRGB(121, 80, 58), Enum.Material.Wood);
            leg.CanCollide = true;
        }
    }
}

export function buildTerrarium(): { root: Folder; plots: Folder } {
    const workspace = game.GetService("Workspace");
    workspace.FindFirstChild("PocketBiomeTerrarium")?.Destroy();
    const root = new Instance("Folder");
    root.Name = "PocketBiomeTerrarium";
    root.Parent = workspace;
    configureGardenLighting();
    buildGreenhouseDetails(root);
    const floor = makePart(root, "GreenhouseFloor", new Vector3(340, 1, 160), new Vector3(0, -0.5, 0), Color3.fromRGB(123, 99, 75), Enum.Material.WoodPlanks);
    floor.CanCollide = true;
    buildSlattedTable(root);
    const plots = new Instance("Folder");
    plots.Name = "GardenPlots";
    plots.Parent = root;
    const spawn = new Instance("SpawnLocation");
    spawn.Name = "GardenSpawn";
    spawn.Anchored = true;
    spawn.CanCollide = false;
    spawn.Transparency = 1;
    spawn.Duration = 0;
    spawn.Size = new Vector3(4, 1, 4);
    spawn.Position = new Vector3(0, 0.5, 18);
    spawn.Neutral = true;
    spawn.Parent = root;
    return { root, plots };
}
