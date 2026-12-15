import { createEllipsoid, createPart, createVerticalCylinder } from "./parts";

type CakePalette = {
	outline: Color3;
	sponge: Color3;
	filling: Color3;
	icing: Color3;
	berry: Color3;
	leaf: Color3;
	sprinkles: Color3[];
};

const palettes: CakePalette[] = [
	{
		outline: Color3.fromRGB(130, 54, 83),
		sponge: Color3.fromRGB(255, 214, 166),
		filling: Color3.fromRGB(239, 111, 151),
		icing: Color3.fromRGB(255, 156, 191),
		berry: Color3.fromRGB(224, 56, 95),
		leaf: Color3.fromRGB(81, 160, 112),
		sprinkles: [Color3.fromRGB(255, 242, 180), Color3.fromRGB(130, 220, 193), Color3.fromRGB(240, 96, 127)],
	},
	{
		outline: Color3.fromRGB(92, 55, 48),
		sponge: Color3.fromRGB(230, 167, 105),
		filling: Color3.fromRGB(145, 82, 55),
		icing: Color3.fromRGB(246, 196, 126),
		berry: Color3.fromRGB(219, 82, 85),
		leaf: Color3.fromRGB(83, 148, 95),
		sprinkles: [Color3.fromRGB(255, 231, 166), Color3.fromRGB(255, 146, 151), Color3.fromRGB(130, 210, 183)],
	},
	{
		outline: Color3.fromRGB(96, 74, 145),
		sponge: Color3.fromRGB(255, 220, 165),
		filling: Color3.fromRGB(160, 197, 242),
		icing: Color3.fromRGB(167, 222, 226),
		berry: Color3.fromRGB(236, 105, 149),
		leaf: Color3.fromRGB(103, 173, 125),
		sprinkles: [Color3.fromRGB(255, 140, 159), Color3.fromRGB(255, 223, 105), Color3.fromRGB(148, 148, 238)],
	},
];

function addFace(model: Model, index: number, palette: CakePalette): void {
	const expression = math.abs(index) % 3;
	const eyeY = -0.01;
	for (const side of [-1, 1]) {
		const eyeX = side * 0.68;
		const wink = expression === 1 && side < 0;
		const eyeHeight = wink ? 0.085 : expression === 2 ? 0.48 : 0.38;
		const eyeWidth = wink ? 0.39 : expression === 2 ? 0.39 : 0.32;
		const eyeFrame = new CFrame(eyeX, eyeY, 3.055).mul(CFrame.Angles(0, 0, wink ? math.rad(-10) : 0));
		createEllipsoid(model, "CakeEyeOutline", new Vector3(eyeWidth + 0.1, eyeHeight + 0.1, 0.16), eyeFrame, palette.outline);
		if (wink) {
			createEllipsoid(model, "CakeEye", new Vector3(eyeWidth, eyeHeight, 0.11), eyeFrame.mul(new CFrame(0, 0, 0.05)), Color3.fromRGB(48, 42, 66));
		} else {
			createEllipsoid(
				model,
				"CakeEyeWhite",
				new Vector3(eyeWidth + 0.02, eyeHeight + 0.02, 0.09),
				eyeFrame.mul(new CFrame(0, 0, 0.08)),
				Color3.fromRGB(255, 251, 239),
			);
			createEllipsoid(
				model,
				"CakeEye",
				new Vector3(eyeWidth * 0.72, eyeHeight * 0.78, 0.08),
				eyeFrame.mul(new CFrame(-0.015, -0.01, 0.14)),
				Color3.fromRGB(48, 42, 66),
			);
			createEllipsoid(
				model,
				"CakeEyeGlint",
				new Vector3(0.105, 0.13, 0.05),
				new CFrame(eyeX - 0.035, eyeY + eyeHeight * 0.2, 3.235),
				Color3.fromRGB(255, 255, 240),
			);
		}
		createEllipsoid(
			model,
			"CakeBlush",
			new Vector3(0.46, 0.22, 0.11),
			new CFrame(side * 1.22, -0.22, 2.93),
			Color3.fromRGB(255, 129, 160),
		);
	}

	const mouthSize = expression === 2 ? new Vector3(0.4, 0.48, 0.12) : expression === 1 ? new Vector3(0.48, 0.16, 0.1) : new Vector3(0.5, 0.24, 0.11);
	createEllipsoid(model, "CakeSmile", mouthSize, new CFrame(0, -0.39, 3.065), Color3.fromRGB(76, 46, 67));
	const tongueSize = expression === 2 ? new Vector3(0.24, 0.13, 0.05) : new Vector3(0.22, 0.09, 0.05);
	createEllipsoid(model, "CakeTongue", tongueSize, new CFrame(0, -0.48, 3.13), Color3.fromRGB(255, 126, 158));
}

function addIcingDrips(model: Model, palette: CakePalette): void {
	const xPositions = [-2.48, -1.84, 0, 1.84, 2.48];
	const yPositions = [0.28, 0.14, 0.39, 0.14, 0.28];
	const radius = 2.98;
	for (let index = 0; index < xPositions.size(); index += 1) {
		const x = xPositions[index];
		const y = yPositions[index];
		if (x === undefined || y === undefined) continue;
		const z = math.sqrt(radius * radius - x * x) + 0.045;
		const height = index % 2 === 0 ? 0.45 : 0.36;
		createEllipsoid(model, "CakeFrostingDrip", new Vector3(0.4, height, 0.21), new CFrame(x, y, z), palette.icing);
	}
}

function addSprinkles(model: Model, index: number, palette: CakePalette): void {
	const xPositions = [-2.48, -1.84, -2.2, -1.55, 1.55, 1.95, 2.28, 2.45];
	const yPositions = [0.47, 0.56, -0.45, 0.44, 0.44, 0.54, -0.4, 0.38];
	for (let sprinkleIndex = 0; sprinkleIndex < xPositions.size(); sprinkleIndex += 1) {
		const x = xPositions[sprinkleIndex];
		const y = yPositions[sprinkleIndex];
		const color = palette.sprinkles[(sprinkleIndex + index) % palette.sprinkles.size()];
		if (x === undefined || y === undefined || !color) continue;
		const rotation = math.rad((sprinkleIndex * 37 + index * 19) % 70 - 35);
		const size = sprinkleIndex % 3 === 0 ? new Vector3(0.12, 0.34, 0.07) : new Vector3(0.11, 0.25, 0.07);
		const z = math.sqrt(9 - x * x) + 0.12;
		const frame = new CFrame(x, y, z).mul(CFrame.Angles(0, 0, rotation));
		createEllipsoid(model, "CakeJimmie", size, frame, color);
	}
}

function addPipingAndBerry(model: Model, palette: CakePalette, index: number): void {
	const radius = 2.25;
	for (let dotIndex = 0; dotIndex < 7; dotIndex += 1) {
		const x = -1.8 + dotIndex * 0.6;
		const z = math.sqrt(radius * radius - x * x);
		const color = dotIndex % 2 === 0 ? Color3.fromRGB(255, 245, 221) : palette.icing;
		createEllipsoid(model, "PipedIcingRosette", new Vector3(0.46, 0.27, 0.42), new CFrame(x, 0.97 + (dotIndex % 2) * 0.025, z), color);
	}

	const berryX = index % 2 === 0 ? 2.1 : -2.1;
	const berryZ = math.sqrt(9 - berryX * berryX) + 0.14;
	createEllipsoid(model, "CandiedStrawberry", new Vector3(0.4, 0.38, 0.26), new CFrame(berryX, 0.52, berryZ), palette.berry);
	for (const leafSide of [-1, 1]) {
		createEllipsoid(
			model,
			"StrawberryLeaf",
			new Vector3(0.2, 0.09, 0.16),
			new CFrame(berryX + leafSide * 0.11, 0.73, berryZ),
			palette.leaf,
		);
	}
	for (let seedIndex = 0; seedIndex < 3; seedIndex += 1) {
		createEllipsoid(
			model,
			"StrawberrySeed",
			new Vector3(0.045, 0.07, 0.035),
			new CFrame(berryX - 0.06 + seedIndex * 0.06, 0.52 - seedIndex * 0.07, berryZ + 0.14),
			Color3.fromRGB(255, 229, 153),
		);
	}
}

export function createCake(parent: Folder, index: number, theme: number): Model {
	const paletteIndex = (math.abs(math.floor(theme)) + math.abs(math.floor(index))) % palettes.size();
	const palette = palettes[paletteIndex] ?? palettes[0];
	const model = new Instance("Model");
	model.Name = `WobblecakeLayer${index}`;
	const root = createPart(model, "Pivot", new Vector3(0.2, 0.2, 0.2), new CFrame(), Color3.fromRGB(255, 255, 255), Enum.PartType.Block, Enum.Material.SmoothPlastic, 1);
	model.PrimaryPart = root;
	createVerticalCylinder(model, "DeepCandyOutline", 5.6, 1.74, new Vector3(0, -0.005, 0), palette.outline);
	createVerticalCylinder(model, "LowerSponge", 5.9, 0.92, new Vector3(0, -0.34, 0), palette.sponge);
	createVerticalCylinder(model, "BerryCreamFilling", 5.98, 0.12, new Vector3(0, -0.64, 0), palette.filling);
	createVerticalCylinder(model, "UpperSponge", 5.9, 0.92, new Vector3(0, 0.28, 0), palette.sponge);
	createVerticalCylinder(model, "PillowyIcingCap", 6.05, 0.48, new Vector3(0, 0.61, 0), palette.icing);
	createVerticalCylinder(model, "PipedBottomEdge", 6, 0.11, new Vector3(0, -0.68, 0), palette.outline);
	addIcingDrips(model, palette);
	addFace(model, index, palette);
	addSprinkles(model, index, palette);
	addPipingAndBerry(model, palette, index);
	model.Parent = parent;
	return model;
}
