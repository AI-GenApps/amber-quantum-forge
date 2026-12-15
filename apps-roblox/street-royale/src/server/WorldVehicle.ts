import { ParcelHopConfig } from "../shared/ParcelHop";
import { createPart } from "./WorldGeometry";
import type { WheelRig } from "./WorldTypes";

function addCarPart(
	car: Model,
	name: string,
	size: Vector3,
	start: CFrame,
	offset: CFrame,
	color: Color3,
	material: Enum.Material,
	shape: Enum.PartType = Enum.PartType.Block,
): Part {
	const part = createPart(car, name, size, start.mul(offset), color, material, false, shape);
	part.CastShadow = true;
	return part;
}

function createWheel(car: Model, start: CFrame, x: number, z: number): WheelRig {
	const tire = addCarPart(
		car,
		"SportTire",
		new Vector3(1.35, 3.05, 3.05),
		start,
		new CFrame(x, -0.45, z),
		Color3.fromRGB(21, 29, 37),
		Enum.Material.Rubber,
		Enum.PartType.Cylinder,
	);
	const hubX = x < 0 ? -0.72 : 0.72;
	const hub = addCarPart(
		car,
		"ForgedAlloyHub",
		new Vector3(0.2, 1.72, 1.72),
		start,
		new CFrame(x + hubX, -0.45, z),
		Color3.fromRGB(255, 172, 74),
		Enum.Material.Metal,
		Enum.PartType.Cylinder,
	);
	const cap = addCarPart(
		car,
		"WheelCenterCap",
		new Vector3(0.24, 0.54, 0.54),
		start,
		new CFrame(x + hubX * 1.12, -0.45, z),
		Color3.fromRGB(27, 54, 71),
		Enum.Material.Metal,
		Enum.PartType.Cylinder,
	);
	return {
		parts: [
			{ part: tire, xOffset: 0 },
			{ part: hub, xOffset: hubX },
			{ part: cap, xOffset: hubX * 1.12 },
		],
		x,
		z,
		front: z < 0,
	};
}

function addNumberPlate(car: Model, start: CFrame): void {
	const plate = addCarPart(
		car,
		"CoastlineNumberPanel",
		new Vector3(2.2, 1.1, 0.14),
		start,
		new CFrame(0, 0.48, -5.15).mul(CFrame.Angles(0, math.rad(180), 0)),
		Color3.fromRGB(255, 188, 83),
		Enum.Material.SmoothPlastic,
	);
	const surface = new Instance("SurfaceGui");
	surface.Name = "RacingNumber";
	surface.Face = Enum.NormalId.Front;
	surface.LightInfluence = 0;
	surface.Parent = plate;
	const number = new Instance("TextLabel");
	number.Size = UDim2.fromScale(1, 1);
	number.BackgroundTransparency = 1;
	number.Font = Enum.Font.GothamBlack;
	number.Text = "01";
	number.TextColor3 = Color3.fromRGB(20, 44, 58);
	number.TextScaled = true;
	number.Parent = surface;
}

export function createVehicle(cell: Model, origin: Vector3): { car: Model; seat: Seat; wheels: WheelRig[] } {
	const car = new Instance("Model");
	car.Name = "StreetRoyaleCar";
	car.Parent = cell;
	const start = new CFrame(origin.add(new Vector3(ParcelHopConfig.start.x, 2.5, ParcelHopConfig.start.z)));
	const root = createPart(
		car,
		"Root",
		new Vector3(9, 2, 14),
		start,
		Color3.fromRGB(14, 186, 220),
		Enum.Material.SmoothPlastic,
		false,
	);
	root.Transparency = 1;
	car.PrimaryPart = root;

	addCarPart(car, "LowerChassis", new Vector3(8.1, 0.55, 13.1), start, new CFrame(0, -0.42, 0), Color3.fromRGB(19, 36, 51), Enum.Material.Metal);
	addCarPart(car, "WideSportBody", new Vector3(8.5, 1.15, 13.2), start, new CFrame(0, 0.35, 0), Color3.fromRGB(15, 179, 212), Enum.Material.SmoothPlastic);
	addCarPart(car, "SculptedHood", new Vector3(7.8, 0.48, 5.7), start, new CFrame(0, 0.99, -3.38), Color3.fromRGB(24, 204, 229), Enum.Material.SmoothPlastic);
	addCarPart(car, "HoodCenterStripe", new Vector3(0.5, 0.09, 5.1), start, new CFrame(0, 1.28, -3.28), Color3.fromRGB(255, 174, 77), Enum.Material.Neon);
	addCarPart(car, "HoodSideStripeLeft", new Vector3(0.18, 0.08, 4.3), start, new CFrame(-2.75, 1.25, -3.45), Color3.fromRGB(255, 237, 179), Enum.Material.SmoothPlastic);
	addCarPart(car, "HoodSideStripeRight", new Vector3(0.18, 0.08, 4.3), start, new CFrame(2.75, 1.25, -3.45), Color3.fromRGB(255, 237, 179), Enum.Material.SmoothPlastic);
	addCarPart(car, "FrontNose", new Vector3(7.2, 0.42, 2.5), start, new CFrame(0, 0.77, -5.82), Color3.fromRGB(14, 151, 191), Enum.Material.SmoothPlastic);
	addCarPart(car, "FrontGrille", new Vector3(3.4, 0.52, 0.16), start, new CFrame(0, 0.26, -6.77), Color3.fromRGB(17, 35, 48), Enum.Material.Metal);
	addCarPart(car, "FrontBumper", new Vector3(8.1, 0.45, 0.68), start, new CFrame(0, -0.17, -6.61), Color3.fromRGB(23, 42, 55), Enum.Material.Metal);
	addCarPart(car, "FrontSplitter", new Vector3(8.6, 0.17, 1.25), start, new CFrame(0, -0.49, -6.33), Color3.fromRGB(242, 121, 59), Enum.Material.Neon);
	for (const x of [-2.65, 2.65]) {
		const headlamp = addCarPart(car, "CrystalHeadlamp", new Vector3(1.82, 0.26, 0.2), start, new CFrame(x, 0.89, -6.5), Color3.fromRGB(255, 241, 192), Enum.Material.Neon);
		const lamp = new Instance("PointLight");
		lamp.Color = Color3.fromRGB(255, 226, 183);
		lamp.Range = 18;
		lamp.Brightness = 1.5;
		lamp.Shadows = false;
		lamp.Parent = headlamp;
	}
	addCarPart(car, "LowCabin", new Vector3(5.8, 1.55, 5.4), start, new CFrame(0, 1.73, 0.35), Color3.fromRGB(16, 42, 61), Enum.Material.SmoothPlastic);
	const windshield = addCarPart(car, "WraparoundWindshield", new Vector3(5.2, 1.12, 0.16), start, new CFrame(0, 2.38, -2.15).mul(CFrame.Angles(math.rad(-14), 0, 0)), Color3.fromRGB(62, 115, 145), Enum.Material.Glass);
	windshield.Transparency = 0.16;
	windshield.Reflectance = 0.14;
	const rearGlass = addCarPart(car, "TaperedRearGlass", new Vector3(4.9, 1.04, 0.16), start, new CFrame(0, 2.41, 2.83).mul(CFrame.Angles(math.rad(14), 0, 0)), Color3.fromRGB(43, 92, 122), Enum.Material.Glass);
	rearGlass.Transparency = 0.2;
	for (const x of [-2.92, 2.92]) {
		for (const z of [-0.58, 1.43]) {
			const sideGlass = addCarPart(car, "SmokedSideGlass", new Vector3(0.14, 0.9, 1.82), start, new CFrame(x, 2.29, z), Color3.fromRGB(58, 110, 137), Enum.Material.Glass);
			sideGlass.Transparency = 0.2;
		}
		addCarPart(car, "CarbonSideSkirt", new Vector3(0.28, 0.35, 7.6), start, new CFrame(x * 1.32, -0.14, 0.24), Color3.fromRGB(255, 134, 62), Enum.Material.Neon);
	}
	addCarPart(car, "LowCoupeRoof", new Vector3(5.1, 0.4, 3.35), start, new CFrame(0, 3.02, 0.56), Color3.fromRGB(14, 51, 72), Enum.Material.Metal);
	addCarPart(car, "RoofStripe", new Vector3(0.58, 0.08, 3.08), start, new CFrame(0, 3.26, 0.56), Color3.fromRGB(255, 170, 72), Enum.Material.Neon);
	addCarPart(car, "RearDeck", new Vector3(7.6, 0.52, 2.3), start, new CFrame(0, 0.99, 5.35), Color3.fromRGB(14, 167, 202), Enum.Material.SmoothPlastic);
	addCarPart(car, "RearWing", new Vector3(7.9, 0.22, 0.5), start, new CFrame(0, 1.63, 6.17), Color3.fromRGB(255, 157, 73), Enum.Material.Neon);
	for (const x of [-2.8, 2.8]) {
		addCarPart(car, "WingSupport", new Vector3(0.22, 0.68, 0.24), start, new CFrame(x, 1.28, 6.02), Color3.fromRGB(24, 45, 59), Enum.Material.Metal);
		for (let segment = 0; segment < 3; segment += 1) {
			addCarPart(car, "SegmentedTailLight", new Vector3(0.62, 0.2, 0.18), start, new CFrame(x + (x < 0 ? 1 : -1) * segment * 0.72, 0.72, 6.7), Color3.fromRGB(255, 70, 103), Enum.Material.Neon);
		}
	}
	addCarPart(car, "RearBumper", new Vector3(8.2, 0.48, 0.7), start, new CFrame(0, -0.18, 6.55), Color3.fromRGB(21, 40, 56), Enum.Material.Metal);
	addCarPart(car, "RearDiffuser", new Vector3(7.5, 0.42, 1.18), start, new CFrame(0, -0.54, 6.28), Color3.fromRGB(245, 128, 65), Enum.Material.Metal);
	for (const x of [-1.85, 1.85]) {
		const exhaustAngle = CFrame.Angles(0, math.rad(90), 0);
		addCarPart(car, "ExhaustHousing", new Vector3(0.72, 0.72, 1.06), start, new CFrame(x, -0.26, 6.96).mul(exhaustAngle), Color3.fromRGB(17, 23, 31), Enum.Material.Metal, Enum.PartType.Cylinder);
		addCarPart(car, "ExhaustMetalLip", new Vector3(0.14, 0.82, 0.82), start, new CFrame(x, -0.26, 7.48).mul(exhaustAngle), Color3.fromRGB(129, 151, 163), Enum.Material.Metal, Enum.PartType.Cylinder);
		addCarPart(car, "ExhaustDarkCore", new Vector3(0.12, 0.5, 0.5), start, new CFrame(x, -0.26, 7.56).mul(exhaustAngle), Color3.fromRGB(6, 10, 16), Enum.Material.Metal, Enum.PartType.Cylinder);
	}
	const underGlow = addCarPart(car, "UnderGlow", new Vector3(6.4, 0.12, 8.8), start, new CFrame(0, -0.78, 0.3), Color3.fromRGB(45, 220, 247), Enum.Material.Neon);
	underGlow.Transparency = 0.16;
	const underGlowLight = new Instance("PointLight");
	underGlowLight.Color = Color3.fromRGB(41, 202, 240);
	underGlowLight.Range = 18;
	underGlowLight.Brightness = 1.1;
	underGlowLight.Shadows = false;
	underGlowLight.Parent = underGlow;
	addNumberPlate(car, start);

	const wheels: WheelRig[] = [];
	for (const x of [-4.16, 4.16]) {
		for (const z of [-4.55, 4.55]) {
			wheels.push(createWheel(car, start, x, z));
		}
	}
	const seat = new Instance("Seat");
	seat.Name = "DriverSeat";
	seat.Size = new Vector3(2, 1, 2);
	seat.CFrame = start.mul(new CFrame(0, 1.18, 0.3));
	seat.Anchored = true;
	seat.CanCollide = false;
	seat.CanTouch = false;
	seat.CanQuery = false;
	seat.Transparency = 1;
	seat.Parent = car;
	return { car, seat, wheels };
}
