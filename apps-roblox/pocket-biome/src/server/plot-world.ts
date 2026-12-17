import { DECORATION_CATALOG, POT_LAYOUT } from "../shared/game-rules";
import { getPlotCenter, type PlotCenter } from "../shared/plot-layout";

const plotColors = [Color3.fromRGB(121, 148, 100), Color3.fromRGB(151, 131, 100), Color3.fromRGB(131, 150, 148), Color3.fromRGB(158, 125, 139)];
const potColors = [Color3.fromRGB(153, 116, 91), Color3.fromRGB(191, 138, 73), Color3.fromRGB(143, 160, 135), Color3.fromRGB(183, 111, 111), Color3.fromRGB(133, 151, 159), Color3.fromRGB(172, 136, 167)];

export type GardenPlot = {
    model: Model;
    center: PlotCenter;
    votes: TextLabel;
};

function makePart(
    parent: Instance,
    name: string,
    size: Vector3,
    position: Vector3,
    color: Color3,
    shape?: Enum.PartType,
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

function addPot(parent: Instance, index: number, center: PlotCenter, point: { x: number; z: number }): void {
    const pot = new Instance("Model");
    pot.Name = `Pot${index}`;
    pot.Parent = parent;
    const base = new Vector3(center.x + point.x, 0, center.z + point.z);
    const color = potColors[(index - 1) % potColors.size()] ?? potColors[0] ?? Color3.fromRGB(153, 116, 91);
    makeCylinder(pot, "Saucer", 3.8, 0.24, base.add(new Vector3(0, 0.24, 0)), Color3.fromRGB(105, 79, 67));
    makeCylinder(pot, "PotBody", 3.2, 1.08, base.add(new Vector3(0, 0.86, 0)), color);
    makeCylinder(pot, "PotRim", 3.72, 0.28, base.add(new Vector3(0, 1.48, 0)), color.Lerp(Color3.fromRGB(250, 228, 180), 0.38));
    makeCylinder(pot, "PotSoil", 2.9, 0.14, base.add(new Vector3(0, 1.63, 0)), Color3.fromRGB(66, 48, 39));
}

function createOwnerLabel(sign: Part, displayName: string): TextLabel {
    const billboard = new Instance("BillboardGui");
    billboard.Name = "GardenNameplate";
    billboard.Adornee = sign;
    billboard.AlwaysOnTop = true;
    billboard.Size = UDim2.fromOffset(190, 58);
    billboard.StudsOffset = new Vector3(0, 3.1, 0);
    billboard.MaxDistance = 56;
    billboard.Parent = sign;
    const name = new Instance("TextLabel");
    name.Name = "OwnerName";
    name.Size = new UDim2(1, 0, 0.62, 0);
    name.BackgroundTransparency = 1;
    name.Font = Enum.Font.Garamond;
    name.Text = `${displayName}'s Garden`;
    name.TextColor3 = Color3.fromRGB(251, 242, 208);
    name.TextScaled = true;
    name.TextStrokeTransparency = 0.45;
    name.Parent = billboard;
    const votes = new Instance("TextLabel");
    votes.Name = "BloomVotes";
    votes.Position = new UDim2(0, 0, 0.62, 0);
    votes.Size = new UDim2(1, 0, 0.38, 0);
    votes.BackgroundTransparency = 1;
    votes.Font = Enum.Font.GothamBold;
    votes.Text = "0 blooms";
    votes.TextColor3 = Color3.fromRGB(252, 211, 119);
    votes.TextScaled = true;
    votes.TextStrokeTransparency = 0.35;
    votes.Parent = billboard;
    return votes;
}

export function createGardenPlot(
    parent: Instance,
    ownerUserId: number,
    displayName: string,
    slot: number,
): GardenPlot | undefined {
    const center = getPlotCenter(slot);
    if (!center) return undefined;
    const model = new Instance("Model");
    model.Name = `GardenPlot_${ownerUserId}`;
    model.SetAttribute("OwnerUserId", ownerUserId);
    model.SetAttribute("PlotSlot", slot);
    model.Parent = parent;
    const color = plotColors[slot % plotColors.size()] ?? plotColors[0] ?? Color3.fromRGB(121, 148, 100);
    const floor = makePart(model, "GardenPad", new Vector3(21, 0.5, 20), new Vector3(center.x, -0.16, center.z), color, undefined, Enum.Material.Grass);
    floor.CanCollide = true;
    const potFolder = new Instance("Folder");
    potFolder.Name = "Pots";
    potFolder.Parent = model;
    POT_LAYOUT.forEach((point, index) => addPot(potFolder, index + 1, center, point));
    const sign = makePart(model, "GardenSign", new Vector3(9, 0.3, 1.4), new Vector3(center.x, 1.2, center.z + 8.2), Color3.fromRGB(93, 74, 53), undefined, Enum.Material.Wood);
    const votes = createOwnerLabel(sign, displayName);
    const decorations = new Instance("Folder");
    decorations.Name = "Decorations";
    decorations.Parent = model;
    return { model, center, votes };
}

export function updateGardenVotes(plot: GardenPlot, voteCount: number): void {
    plot.votes.Text = `${voteCount} ${voteCount === 1 ? "bloom" : "blooms"}`;
}

export function updateGardenDecorations(plot: GardenPlot, decorationIds: readonly string[]): void {
    const folder = plot.model.FindFirstChild("Decorations");
    if (!folder) return;
    folder.GetChildren().forEach((child) => child.Destroy());
    for (const decorationId of decorationIds) {
        const decoration = DECORATION_CATALOG.find((entry) => entry.id === decorationId);
        if (!decoration) continue;
        if (decoration.id === "sun-chime") {
            makePart(folder, "SunChimeFrame", new Vector3(0.22, 2, 0.22), new Vector3(plot.center.x + 8.1, 1.3, plot.center.z - 7.7), Color3.fromRGB(190, 139, 66), undefined, Enum.Material.Metal);
            for (let index = 0; index < 3; index += 1) {
                makePart(folder, `SunChimeBell${index}`, new Vector3(0.6, 0.6, 0.6), new Vector3(plot.center.x + 7.5 + index * 0.6, 0.3, plot.center.z - 7.7), Color3.fromRGB(229, 188, 105), Enum.PartType.Ball, Enum.Material.Metal);
            }
        } else if (decoration.id === "moss-mat") {
            makePart(folder, "MossMat", new Vector3(7, 0.12, 3.5), new Vector3(plot.center.x, 0.28, plot.center.z - 7.1), Color3.fromRGB(88, 125, 74), undefined, Enum.Material.Grass);
        } else if (decoration.id === "moon-lantern") {
            makePart(folder, "MoonLanternPole", new Vector3(0.25, 2.8, 0.25), new Vector3(plot.center.x - 8, 1.5, plot.center.z + 7), Color3.fromRGB(82, 90, 113), undefined, Enum.Material.Metal);
            makePart(folder, "MoonLantern", new Vector3(1.2, 1.2, 1.2), new Vector3(plot.center.x - 8, 3, plot.center.z + 7), Color3.fromRGB(194, 183, 239), Enum.PartType.Ball, Enum.Material.Neon);
        }
    }
}
