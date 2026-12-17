import { createEllipsoid, createPart, createVerticalCylinder } from "./parts";
import { themeById } from "../../shared/themes";

function color(rgb: number): Color3 {
	return Color3.fromRGB(math.floor(rgb / 65536) % 256, math.floor(rgb / 256) % 256, rgb % 256);
}

function addSky(parent: Folder, skyTop: Color3, skyBottom: Color3): void {
	const panel = createPart(
		parent,
		"TurquoiseStorybookSky",
		new Vector3(140, 57, 0.45),
		new CFrame(0, 16.5, -27),
		skyBottom,
	);
	const surface = new Instance("SurfaceGui");
	surface.Name = "BakerySkyWash";
	surface.Face = Enum.NormalId.Back;
	surface.LightInfluence = 0;
	surface.AlwaysOnTop = false;
	surface.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud;
	surface.PixelsPerStud = 24;
	surface.Parent = panel;
	const fill = new Instance("Frame");
	fill.Size = UDim2.fromScale(1, 1);
	fill.BorderSizePixel = 0;
	fill.BackgroundColor3 = skyBottom;
	fill.Parent = surface;
	const gradient = new Instance("UIGradient");
	gradient.Color = new ColorSequence(skyTop, skyBottom);
	gradient.Rotation = 90;
	gradient.Parent = fill;
}

function addCloud(parent: Folder, x: number, y: number, scale: number, z: number, name: string, cloudColor: Color3): void {
	createEllipsoid(parent, `${name}PuffLeft`, new Vector3(3.8, 1.6, 0.8).mul(scale), new CFrame(x - 1.7 * scale, y, z), cloudColor);
	createEllipsoid(parent, `${name}PuffCenter`, new Vector3(4.7, 2.25, 0.9).mul(scale), new CFrame(x, y + 0.42 * scale, z - 0.1), cloudColor);
	createEllipsoid(parent, `${name}PuffRight`, new Vector3(3.4, 1.5, 0.75).mul(scale), new CFrame(x + 1.85 * scale, y - 0.08 * scale, z), cloudColor);
}

function addCandyHills(parent: Folder, firstColor: Color3, secondColor: Color3): void {
	const hills = [
		{ x: -23, y: -6.4, size: new Vector3(17, 11, 3.2), color: firstColor },
		{ x: -14, y: -8.2, size: new Vector3(15, 8.5, 2.7), color: secondColor },
		{ x: 23, y: -6.7, size: new Vector3(19, 10.8, 3.4), color: secondColor },
		{ x: 14, y: -8.3, size: new Vector3(16, 8, 2.8), color: firstColor },
	];
	for (const hill of hills) createEllipsoid(parent, "PastelCandyHill", hill.size, new CFrame(hill.x, hill.y, -20), hill.color);
	for (const x of [-24, -19, 19, 25]) {
		createEllipsoid(parent, "HillCandyDot", new Vector3(0.65, 0.65, 0.3), new CFrame(x, -1.3, -17), Color3.fromRGB(255, 245, 193));
	}
}

function addAwningTier(parent: Folder, name: string, width: number, y: number, z: number, stripeWidth: number, palette: Color3[]): void {
	const panel = createPart(parent, `${name}Panel`, new Vector3(width, 0.82, 4.4), new CFrame(0, y, z), palette[1] ?? Color3.fromRGB(255, 235, 210));
	panel.Transparency = 0.02;
	const stripeCount = math.floor(width / stripeWidth);
	for (let index = 0; index < stripeCount; index += 1) {
		const x = -width / 2 + stripeWidth * index + stripeWidth / 2;
		const color = palette[index % palette.size()];
		if (!color) continue;
		createPart(parent, `${name}RibbonStripe`, new Vector3(stripeWidth + 0.04, 0.84, 4.46), new CFrame(x, y, z + 0.015), color);
		createEllipsoid(parent, `${name}Scallop`, new Vector3(stripeWidth + 0.08, 0.9, 0.62), new CFrame(x, y - 0.59, z + 2.04), color);
	}
	createPart(parent, `${name}GoldTrim`, new Vector3(width, 0.16, 0.3), new CFrame(0, y - 0.32, z + 2.08), palette[1] ?? Color3.fromRGB(255, 224, 153));
}

function addBakeryFacade(parent: Folder, awning: Color3, trim: Color3): void {
	addAwningTier(parent, "BakeryAwning", 100, 21, -17, 4, [awning, trim]);
	for (const x of [-49, 49]) {
		createVerticalCylinder(parent, "BakeryCandyPillarOutline", 2.4, 15, new Vector3(x, 13.5, -17), awning);
		createVerticalCylinder(parent, "BakeryCandyPillar", 1.8, 14.6, new Vector3(x, 13.5, -16.85), trim);
		for (const y of [8.5, 13.5, 18.5]) {
			createEllipsoid(parent, "PillarCandyStripe", new Vector3(1.95, 1.1, 1.95), new CFrame(x, y, -16.7), awning);
		}
	}
}

function addCountertop(parent: Folder, counter: Color3, accent: Color3, trim: Color3): void {
	const top = createPart(parent, "GinghamCountertop", new Vector3(140, 0.6, 110), new CFrame(0, -1.05, 22), counter);
	const surface = new Instance("SurfaceGui");
	surface.Name = "PinkGingham";
	surface.Face = Enum.NormalId.Top;
	surface.LightInfluence = 0;
	surface.AlwaysOnTop = false;
	surface.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud;
	surface.PixelsPerStud = 32;
	surface.Parent = top;
	const base = new Instance("Frame");
	base.Size = UDim2.fromScale(1, 1);
	base.BackgroundColor3 = counter;
	base.BorderSizePixel = 0;
	base.Parent = surface;
	for (let index = 0; index < 28; index += 1) {
		if (index % 2 === 0) {
			const stripe = new Instance("Frame");
			stripe.Size = new UDim2(1 / 28, 0, 1, 0);
			stripe.Position = new UDim2(index / 28, 0, 0, 0);
			stripe.BackgroundColor3 = accent;
			stripe.BackgroundTransparency = 0.56;
			stripe.BorderSizePixel = 0;
			stripe.Parent = base;
		}
	}
	for (let index = 0; index < 16; index += 1) {
		if (index % 2 === 0) {
			const stripe = new Instance("Frame");
			stripe.Size = new UDim2(1, 0, 1 / 16, 0);
			stripe.Position = new UDim2(0, 0, index / 16, 0);
			stripe.BackgroundColor3 = accent;
			stripe.BackgroundTransparency = 0.56;
			stripe.BorderSizePixel = 0;
			stripe.Parent = base;
		}
	}
	createPart(parent, "CounterFrontApron", new Vector3(140, 1.35, 1.5), new CFrame(0, -1.75, 76), accent);
	createPart(parent, "CounterGoldLip", new Vector3(140, 0.12, 1.65), new CFrame(0, -1.13, 75.92), Color3.fromRGB(255, 223, 157));
	createPart(parent, "CounterApronStripe", new Vector3(140, 0.23, 0.08), new CFrame(0, -1.7, 76.78), trim);
}

function addPedestalPlate(parent: Folder, trim: Color3, accent: Color3): void {
	createVerticalCylinder(parent, "PedestalFoot", 4.05, 0.16, new Vector3(0, -0.67, 0), trim);
	createVerticalCylinder(parent, "PedestalStem", 1.62, 0.54, new Vector3(0, -0.36, 0), accent);
	createEllipsoid(parent, "PlateNeck", new Vector3(2.25, 0.32, 2.25), new CFrame(0, -0.17, 0), trim);
	createVerticalCylinder(parent, "PlateDarkOutline", 8.72, 0.2, new Vector3(0, -0.12, 0), accent);
	createVerticalCylinder(parent, "PlateVanillaTop", 8.6, 0.2, new Vector3(0, -0.1, 0), trim);
	for (let index = 0; index < 24; index += 1) {
		const angle = (math.pi * 2 * index) / 24;
		const x = math.cos(angle) * 4.11;
		const z = math.sin(angle) * 4.11;
		const color = index % 2 === 0 ? accent : trim;
		createEllipsoid(parent, "PlateScallopPearl", new Vector3(0.34, 0.16, 0.34), new CFrame(x, -0.005, z), color);
	}
	for (let index = 0; index < 8; index += 1) {
		const angle = (math.pi * 2 * index) / 8;
		const x = math.cos(angle) * 3.42;
		const z = math.sin(angle) * 3.42;
		createEllipsoid(parent, "PlateSugarFlower", new Vector3(0.13, 0.035, 0.13), new CFrame(x, 0.017, z), accent);
	}
}

export function createStage(parent: Folder, themeId: string): void {
	const stageTheme = themeById(themeId).stage;
	const skyTop = color(stageTheme.skyTop);
	const skyBottom = color(stageTheme.skyBottom);
	const hill = color(stageTheme.hill);
	const awning = color(stageTheme.awning);
	const stripe = color(stageTheme.awningStripe);
	const counter = color(stageTheme.counter);
	const glow = color(stageTheme.glow);
	addSky(parent, skyTop, skyBottom);
	addCandyHills(parent, hill, awning);
	addCloud(parent, -21, 9.5, 0.95, -17, "CloudFarLeft", stripe);
	addCloud(parent, -11, 12.5, 0.9, -17, "CloudLeft", stripe);
	addCloud(parent, 11, 11.5, 0.9, -17, "CloudRight", stripe);
	addCloud(parent, 21, 9.5, 0.95, -17, "CloudFarRight", stripe);
	addBakeryFacade(parent, awning, stripe);
	addCountertop(parent, counter, awning, stripe);
	addPedestalPlate(parent, stripe, glow);
}
