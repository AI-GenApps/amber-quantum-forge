import { createPart, createSurfaceSign } from "./WorldGeometry";

function addLight(cell: Model, origin: Vector3, x: number, z: number): void {
	createPart(
		cell,
		"CoastLampPole",
		new Vector3(0.7, 13, 0.7),
		new CFrame(origin.add(new Vector3(x, 6.5, z))),
		Color3.fromRGB(32, 67, 83),
		Enum.Material.Metal,
		false,
	);
	createPart(
		cell,
		"CoastLampArm",
		new Vector3(3.2, 0.45, 0.55),
		new CFrame(origin.add(new Vector3(x + (x < 0 ? 1.3 : -1.3), 12.2, z))),
		Color3.fromRGB(46, 90, 106),
		Enum.Material.Metal,
		false,
	);
	const bulb = createPart(
		cell,
		"CoastLampBulb",
		new Vector3(1.2, 0.65, 1.2),
		new CFrame(origin.add(new Vector3(x + (x < 0 ? 2.7 : -2.7), 11.8, z))),
		Color3.fromRGB(255, 219, 146),
		Enum.Material.Neon,
		false,
		Enum.PartType.Ball,
	);
	const light = new Instance("PointLight");
	light.Color = Color3.fromRGB(255, 206, 127);
	light.Range = 26;
	light.Brightness = 1.8;
	light.Shadows = false;
	light.Parent = bulb;
}

function addPalm(cell: Model, origin: Vector3, x: number, z: number, variant: number): void {
	const lean = variant % 2 === 0 ? -0.1 : 0.12;
	createPart(
		cell,
		"PalmTrunk",
		new Vector3(15, 1.8, 1.8),
		new CFrame(origin.add(new Vector3(x, 7.5, z))).mul(CFrame.Angles(0, 0, math.rad(90) + lean)),
		Color3.fromRGB(151, 102, 66),
		Enum.Material.Wood,
		false,
		Enum.PartType.Cylinder,
	);
	for (let index = 0; index < 5; index += 1) {
		const frond = new Instance("WedgePart");
		frond.Name = "PalmFrond";
		frond.Size = new Vector3(10, 1.3, 3.2);
		frond.CFrame = new CFrame(origin.add(new Vector3(x, 14.8, z))).mul(CFrame.Angles(math.rad(24), math.rad(index * 72), math.rad(index % 2 === 0 ? -12 : 12)));
		frond.Color = index % 2 === 0 ? Color3.fromRGB(69, 164, 111) : Color3.fromRGB(93, 188, 120);
		frond.Material = Enum.Material.Grass;
		frond.Anchored = true;
		frond.CanCollide = false;
		frond.CanTouch = false;
		frond.CanQuery = false;
		frond.CastShadow = false;
		frond.Parent = cell;
	}
}

function addPlanter(cell: Model, origin: Vector3, x: number, z: number, variant: number): void {
	createPart(
		cell,
		"BoardwalkPlanter",
		new Vector3(13, 1.2, 4.4),
		new CFrame(origin.add(new Vector3(x, 0.6, z))),
		Color3.fromRGB(244, 167, 100),
		Enum.Material.Brick,
		false,
	);
	const flowerColors = [Color3.fromRGB(255, 205, 99), Color3.fromRGB(250, 126, 141), Color3.fromRGB(117, 220, 194)];
	for (let index = 0; index < 4; index += 1) {
		const flower = createPart(
			cell,
			"CoastFlower",
			new Vector3(1.6, 1.6, 1.6),
			new CFrame(origin.add(new Vector3(x - 4 + index * 2.7, 1.7, z))),
			flowerColors[(index + variant) % 3],
			Enum.Material.Neon,
			false,
			Enum.PartType.Ball,
		);
		flower.Transparency = 0.08;
	}
}

function addPierGate(cell: Model, origin: Vector3): void {
	for (const x of [-22, 22]) {
		createPart(
			cell,
			"PierGatePost",
			new Vector3(2.2, 15, 2.2),
			new CFrame(origin.add(new Vector3(x, 7.5, -163))),
			Color3.fromRGB(29, 79, 100),
			Enum.Material.Metal,
			false,
		);
		createPart(
			cell,
			"PierGateCap",
			new Vector3(3.6, 1.8, 3.6),
			new CFrame(origin.add(new Vector3(x, 16, -163))),
			Color3.fromRGB(255, 177, 94),
			Enum.Material.Neon,
			false,
		);
	}
	const sign = createPart(
		cell,
		"SunsetPierSign",
		new Vector3(40, 4.4, 1.2),
		new CFrame(origin.add(new Vector3(0, 15.5, -162.5))),
		Color3.fromRGB(29, 70, 94),
		Enum.Material.SmoothPlastic,
		false,
	);
	createSurfaceSign(sign, "SUNSET PIER", Color3.fromRGB(255, 191, 99));
}

function addLighthouse(cell: Model, origin: Vector3): void {
	createPart(cell, "LighthouseBase", new Vector3(18, 9, 18), new CFrame(origin.add(new Vector3(-91, 4.5, -199))), Color3.fromRGB(240, 163, 102), Enum.Material.Brick, false);
	createPart(cell, "LighthouseTower", new Vector3(10, 32, 10), new CFrame(origin.add(new Vector3(-91, 23, -199))), Color3.fromRGB(245, 225, 192), Enum.Material.SmoothPlastic, false);
	createPart(cell, "LighthouseStripe", new Vector3(10.2, 5, 10.2), new CFrame(origin.add(new Vector3(-91, 21, -199))), Color3.fromRGB(228, 106, 94), Enum.Material.SmoothPlastic, false);
	createPart(cell, "LighthouseLantern", new Vector3(13, 7, 13), new CFrame(origin.add(new Vector3(-91, 42.5, -199))), Color3.fromRGB(36, 112, 137), Enum.Material.Glass, false).Transparency = 0.12;
	const beacon = createPart(cell, "LighthouseBeacon", new Vector3(2.4, 2.4, 2.4), new CFrame(origin.add(new Vector3(-91, 47.5, -199))), Color3.fromRGB(255, 231, 170), Enum.Material.Neon, false, Enum.PartType.Ball);
	const light = new Instance("PointLight");
	light.Color = Color3.fromRGB(255, 223, 156);
	light.Range = 48;
	light.Brightness = 1.1;
	light.Shadows = false;
	light.Parent = beacon;
}

function addDistantIsland(cell: Model, origin: Vector3, x: number, z: number, size: Vector3, color: Color3): void {
	const hill = new Instance("WedgePart");
	hill.Name = "DistantCoastalIsland";
	hill.Size = size;
	hill.CFrame = new CFrame(origin.add(new Vector3(x, size.Y / 2 - 0.5, z)));
	hill.Color = color;
	hill.Material = Enum.Material.Grass;
	hill.Anchored = true;
	hill.CanCollide = false;
	hill.CanTouch = false;
	hill.CanQuery = false;
	hill.CastShadow = false;
	hill.Parent = cell;
}

export function applyCoastalLighting(): void {
	const lighting = game.GetService("Lighting");
	lighting.GlobalShadows = true;
	lighting.ClockTime = 17.55;
	lighting.Brightness = 3.2;
	lighting.Ambient = Color3.fromRGB(188, 138, 167);
	lighting.OutdoorAmbient = Color3.fromRGB(225, 173, 177);
	lighting.EnvironmentDiffuseScale = 0.62;
	lighting.EnvironmentSpecularScale = 0.5;
	lighting.ExposureCompensation = 0.28;
	lighting.FogColor = Color3.fromRGB(205, 155, 183);
	lighting.FogStart = 560;
	lighting.FogEnd = 1500;
	let atmosphere = lighting.FindFirstChild("StreetRoyaleAtmosphere");
	if (!atmosphere) {
		atmosphere = new Instance("Atmosphere");
		atmosphere.Name = "StreetRoyaleAtmosphere";
		atmosphere.Parent = lighting;
	}
	if (atmosphere.IsA("Atmosphere")) {
		atmosphere.Density = 0.16;
		atmosphere.Offset = 0.16;
		atmosphere.Color = Color3.fromRGB(255, 204, 190);
		atmosphere.Decay = Color3.fromRGB(131, 117, 177);
		atmosphere.Glare = 0.32;
		atmosphere.Haze = 1.2;
	}
	let grade = lighting.FindFirstChild("StreetRoyaleColorGrade");
	if (!grade) {
		grade = new Instance("ColorCorrectionEffect");
		grade.Name = "StreetRoyaleColorGrade";
		grade.Parent = lighting;
	}
	if (grade.IsA("ColorCorrectionEffect")) {
		grade.Brightness = 0.08;
		grade.Contrast = 0.08;
		grade.Saturation = 0.22;
		grade.TintColor = Color3.fromRGB(255, 229, 235);
	}
	let bloom = lighting.FindFirstChild("StreetRoyaleNeonBloom");
	if (!bloom) {
		bloom = new Instance("BloomEffect");
		bloom.Name = "StreetRoyaleNeonBloom";
		bloom.Parent = lighting;
	}
	if (bloom.IsA("BloomEffect")) {
		bloom.Intensity = 0.38;
		bloom.Size = 24;
		bloom.Threshold = 1.2;
	}
}

export function buildStreetscape(cell: Model, origin: Vector3): void {
	createPart(cell, "CoastalGround", new Vector3(430, 1, 440), new CFrame(origin.add(new Vector3(0, -0.55, -4))), Color3.fromRGB(119, 164, 133), Enum.Material.Grass, true);
	const water = createPart(cell, "PacificBlue", new Vector3(530, 1, 600), new CFrame(origin.add(new Vector3(0, -0.38, -505))), Color3.fromRGB(44, 160, 190), Enum.Material.Water, false);
	water.Transparency = 0.08;
	water.Reflectance = 0.12;
	createPart(cell, "GoldenSands", new Vector3(420, 0.55, 35), new CFrame(origin.add(new Vector3(0, -0.02, -191))), Color3.fromRGB(239, 198, 132), Enum.Material.Sand, true);
	createPart(cell, "MainBoulevard", new Vector3(56, 0.55, 340), new CFrame(origin.add(new Vector3(0, 0.22, 0))), Color3.fromRGB(69, 74, 101), Enum.Material.Asphalt, true);
	for (const z of [80, -80]) {
		createPart(cell, "CrossStreet", new Vector3(330, 0.55, 38), new CFrame(origin.add(new Vector3(0, 0.23, z))), Color3.fromRGB(72, 77, 104), Enum.Material.Asphalt, true);
	}
	for (const x of [-35, 35]) {
		createPart(cell, "BoardwalkSidewalk", new Vector3(6, 0.5, 340), new CFrame(origin.add(new Vector3(x, 0.38, 0))), Color3.fromRGB(207, 190, 157), Enum.Material.Concrete, false);
		createPart(cell, "CurbStripe", new Vector3(1, 0.32, 340), new CFrame(origin.add(new Vector3(x < 0 ? x + 3.1 : x - 3.1, 0.72, 0))), Color3.fromRGB(247, 173, 97), Enum.Material.Neon, false);
	}
	for (let index = 0; index < 12; index += 1) {
		const z = 150 - index * 28;
		createPart(cell, "DoubleCenterDash", new Vector3(0.55, 0.1, 11), new CFrame(origin.add(new Vector3(-1, 0.56, z))), Color3.fromRGB(255, 195, 96), Enum.Material.Neon, false);
		createPart(cell, "DoubleCenterDash", new Vector3(0.55, 0.1, 11), new CFrame(origin.add(new Vector3(1, 0.56, z))), Color3.fromRGB(255, 195, 96), Enum.Material.Neon, false);
	}
	for (const crossingZ of [80, 0, -80]) {
		for (let stripe = 0; stripe < 7; stripe += 1) {
			createPart(
				cell,
				"IvoryCrosswalk",
				new Vector3(42, 0.12, 1.35),
				new CFrame(origin.add(new Vector3(0, 0.58, crossingZ + stripe * 2.2 - 6.6))),
				Color3.fromRGB(247, 231, 201),
				Enum.Material.SmoothPlastic,
				false,
			);
		}
	}
	for (const x of [-175, 175]) {
		createPart(cell, "CoastlineSafetyWall", new Vector3(3, 2.4, 360), new CFrame(origin.add(new Vector3(x, 1.2, 0))), Color3.fromRGB(40, 91, 111), Enum.Material.Concrete, true);
		for (const z of [145, 75, 5, -65, -135]) {
			createPart(cell, "WallCapLight", new Vector3(3.5, 0.7, 2.6), new CFrame(origin.add(new Vector3(x, 2.7, z))), Color3.fromRGB(255, 180, 93), Enum.Material.Neon, false);
		}
	}
	for (const z of [145, 65, -15, -95, -155]) {
		addLight(cell, origin, -40, z);
		addLight(cell, origin, 40, z);
	}
	for (const z of [145, 35, -112]) {
		addPalm(cell, origin, -53, z, 0);
		addPalm(cell, origin, 53, z - 18, 1);
	}
	for (let index = 0; index < 4; index += 1) {
		addPlanter(cell, origin, index % 2 === 0 ? -46 : 46, 112 - index * 55, index);
	}
	createPart(cell, "PierWalkway", new Vector3(38, 0.8, 92), new CFrame(origin.add(new Vector3(0, 0.08, -249))), Color3.fromRGB(178, 132, 96), Enum.Material.WoodPlanks, false);
	for (const x of [-19, 19]) {
		createPart(cell, "PierRail", new Vector3(0.8, 2.6, 90), new CFrame(origin.add(new Vector3(x, 1.7, -249))), Color3.fromRGB(243, 211, 160), Enum.Material.Wood, false);
		for (let index = 0; index < 6; index += 1) {
			createPart(cell, "PierPost", new Vector3(1.2, 3.4, 1.2), new CFrame(origin.add(new Vector3(x, 1.7, -210 - index * 15))), Color3.fromRGB(255, 190, 112), Enum.Material.Neon, false);
		}
	}
	addPierGate(cell, origin);
	addLighthouse(cell, origin);
	addDistantIsland(cell, origin, -150, -430, new Vector3(110, 30, 52), Color3.fromRGB(65, 135, 119));
	addDistantIsland(cell, origin, 150, -480, new Vector3(128, 35, 64), Color3.fromRGB(79, 151, 126));
}
