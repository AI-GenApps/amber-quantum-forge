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
    part.Size = size;
    part.Position = position;
    part.Color = color;
    part.Material = material;
    part.Parent = parent;
    return part;
}

export function buildStage(): void {
    const workspace = game.GetService("Workspace");
    const previous = workspace.FindFirstChild("DressRehearsalStage");
    previous?.Destroy();
    const stage = new Instance("Folder");
    stage.Name = "DressRehearsalStage";
    stage.Parent = workspace;
    makePart(stage, "StudioFloor", new Vector3(70, 1, 70), new Vector3(0, -0.5, 0), Color3.fromRGB(236, 222, 198));
    makePart(stage, "FlatLayTable", new Vector3(18, 1, 10), new Vector3(0, 2, 0), Color3.fromRGB(249, 242, 225), Enum.Material.WoodPlanks);
    makePart(stage, "TableLegLeft", new Vector3(1, 3, 1), new Vector3(-7, 0.5, -3.5), Color3.fromRGB(140, 103, 72), Enum.Material.Wood);
    makePart(stage, "TableLegRight", new Vector3(1, 3, 1), new Vector3(7, 0.5, -3.5), Color3.fromRGB(140, 103, 72), Enum.Material.Wood);
    makePart(stage, "HarbourBackdrop", new Vector3(32, 16, 1), new Vector3(0, 7.5, -8), Color3.fromRGB(205, 224, 230));
    const spawn = new Instance("SpawnLocation");
    spawn.Name = "StylistSpawn";
    spawn.Anchored = true;
    spawn.Size = new Vector3(6, 1, 6);
    spawn.Position = new Vector3(0, 0.5, 12);
    spawn.Color = Color3.fromRGB(236, 205, 150);
    spawn.Neutral = true;
    spawn.Parent = stage;
}
