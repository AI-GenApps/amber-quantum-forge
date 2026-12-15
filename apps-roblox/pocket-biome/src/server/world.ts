import { POT_LAYOUT } from "../shared/game-rules";

function makePart(
    parent: Instance,
    name: string,
    size: Vector3,
    position: Vector3,
    color: Color3,
    shape: Enum.PartType | undefined = undefined,
): Part {
    const part = new Instance("Part");
    part.Name = name;
    part.Anchored = true;
    part.Size = size;
    part.Position = position;
    part.Color = color;
    part.Material = Enum.Material.SmoothPlastic;
    if (shape !== undefined) {
        part.Shape = shape;
        if (shape === Enum.PartType.Cylinder) part.Orientation = new Vector3(0, 0, 90);
    }
    part.Parent = parent;
    return part;
}

function addPotLabel(pot: Part, index: number): void {
    const billboard = new Instance("BillboardGui");
    billboard.Name = `PotLabel${index}`;
    billboard.Size = UDim2.fromOffset(74, 28);
    billboard.StudsOffset = new Vector3(0, 1.9, 0);
    billboard.AlwaysOnTop = true;
    billboard.Parent = pot;
    const label = new Instance("TextLabel");
    label.Size = UDim2.fromScale(1, 1);
    label.BackgroundTransparency = 1;
    label.Text = `POT ${index}`;
    label.TextColor3 = Color3.fromRGB(48, 77, 52);
    label.TextStrokeTransparency = 0.75;
    label.Font = Enum.Font.GothamBold;
    label.TextScaled = true;
    label.Parent = billboard;
}

export function buildTerrarium(): void {
    const workspace = game.GetService("Workspace");
    const previous = workspace.FindFirstChild("PocketBiomeTerrarium");
    previous?.Destroy();
    const terrarium = new Instance("Folder");
    terrarium.Name = "PocketBiomeTerrarium";
    terrarium.Parent = workspace;
    makePart(terrarium, "GardenFloor", new Vector3(70, 1, 70), new Vector3(0, -0.5, 0), Color3.fromRGB(221, 233, 213));
    makePart(terrarium, "TerrariumTable", new Vector3(23, 1, 11), new Vector3(0, 2, 0), Color3.fromRGB(155, 119, 82));
    makePart(terrarium, "TableLegLeft", new Vector3(1, 3, 1), new Vector3(-9, 0.5, -4), Color3.fromRGB(111, 83, 59));
    makePart(terrarium, "TableLegRight", new Vector3(1, 3, 1), new Vector3(9, 0.5, -4), Color3.fromRGB(111, 83, 59));
    POT_LAYOUT.forEach((point, offset) => {
        const index = offset + 1;
        const position = new Vector3(point.x, 3.4, point.z);
        const pot = makePart(
            terrarium,
            `Pot${index}`,
            new Vector3(3.6, 1.8, 3.6),
            position,
            Color3.fromRGB(185, 119, 78),
            Enum.PartType.Cylinder,
        );
        makePart(
            terrarium,
            `Soil${index}`,
            new Vector3(2.8, 0.25, 2.8),
            new Vector3(point.x, 4.2, point.z),
            Color3.fromRGB(82, 68, 51),
            Enum.PartType.Cylinder,
        );
        addPotLabel(pot, index);
    });
    const spawn = new Instance("SpawnLocation");
    spawn.Name = "GardenSpawn";
    spawn.Anchored = true;
    spawn.Size = new Vector3(6, 1, 6);
    spawn.Position = new Vector3(0, 0.5, 12);
    spawn.Color = Color3.fromRGB(153, 197, 148);
    spawn.Neutral = true;
    spawn.Parent = terrarium;
}
