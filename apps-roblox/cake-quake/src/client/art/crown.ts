import { createEllipsoid, createPart, createVerticalCylinder } from "./parts";

function createTooth(parent: Model, index: number): void {
	const x = -1.12 + index * 0.56;
	const tooth = new Instance("WedgePart");
	tooth.Name = "CrownPeak";
	tooth.Size = new Vector3(0.62, 1.08, 0.42);
	tooth.CFrame = new CFrame(x, 0.93, 1.03).mul(CFrame.Angles(0, math.rad(90), 0));
	tooth.Color = index % 2 === 0 ? Color3.fromRGB(255, 213, 108) : Color3.fromRGB(255, 228, 139);
	tooth.Material = Enum.Material.SmoothPlastic;
	tooth.Anchored = true;
	tooth.CanCollide = false;
	tooth.CanTouch = false;
	tooth.CanQuery = false;
	tooth.CastShadow = false;
	tooth.Parent = parent;
	createEllipsoid(parent, "CrownTipPearl", new Vector3(0.23, 0.23, 0.23), new CFrame(x, 1.48, 1.04), Color3.fromRGB(255, 242, 185));
}

export function createCrown(parent: Folder): Model {
	const model = new Instance("Model");
	model.Name = "WobblecakeCrown";
	const root = createPart(model, "BottomPivot", new Vector3(0.2, 0.2, 0.2), new CFrame(), Color3.fromRGB(255, 255, 255), Enum.PartType.Block, Enum.Material.SmoothPlastic, 1);
	model.PrimaryPart = root;
	createVerticalCylinder(model, "CrownShadowBand", 2.78, 0.31, new Vector3(0, 0.17, 0), Color3.fromRGB(153, 90, 51));
	createVerticalCylinder(model, "GoldCrownBand", 2.64, 0.3, new Vector3(0, 0.25, 0), Color3.fromRGB(255, 199, 74));
	createEllipsoid(model, "CrownDome", new Vector3(2.54, 0.45, 2.54), new CFrame(0, 0.44, 0), Color3.fromRGB(255, 216, 107));
	for (let index = 0; index < 5; index += 1) createTooth(model, index);
	createEllipsoid(model, "RubySetting", new Vector3(0.68, 0.68, 0.2), new CFrame(0, 0.5, 1.34), Color3.fromRGB(145, 57, 79));
	createEllipsoid(model, "RubyGem", new Vector3(0.44, 0.5, 0.2), new CFrame(0, 0.53, 1.44), Color3.fromRGB(255, 102, 135));
	createEllipsoid(model, "GemGlint", new Vector3(0.11, 0.16, 0.045), new CFrame(-0.07, 0.62, 1.55), Color3.fromRGB(255, 246, 213));
	createEllipsoid(model, "MintSideGem", new Vector3(0.29, 0.34, 0.15), new CFrame(-0.83, 0.34, 1.2), Color3.fromRGB(100, 218, 192));
	createEllipsoid(model, "LilacSideGem", new Vector3(0.29, 0.34, 0.15), new CFrame(0.83, 0.34, 1.2), Color3.fromRGB(174, 144, 229));
	createVerticalCylinder(model, "CrownBaseBead", 2.88, 0.08, new Vector3(0, 0.06, 0), Color3.fromRGB(255, 238, 180));
	model.Parent = parent;
	return model;
}
