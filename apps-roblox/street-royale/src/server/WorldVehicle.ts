import { ParcelHopConfig } from "../shared/ParcelHop";
import { defaultVehicleId, vehicleForId, type VehicleId, type VehicleSpec } from "../shared/vehicle-catalog";
import { createPart } from "./WorldGeometry";
import type { WheelRig } from "./WorldTypes";

function fromRgb(value: [number, number, number]): Color3 {
	return Color3.fromRGB(value[0], value[1], value[2]);
}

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

function createWheel(car: Model, start: CFrame, x: number, z: number, hubColor: Color3, accentColor: Color3): WheelRig {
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
		hubColor,
		Enum.Material.Metal,
		Enum.PartType.Cylinder,
	);
	const cap = addCarPart(
		car,
		"WheelCenterCap",
		new Vector3(0.24, 0.54, 0.54),
		start,
		new CFrame(x + hubX * 1.12, -0.45, z),
		accentColor,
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

function addNumberPlate(car: Model, start: CFrame, accentColor: Color3, plateNumber: string): void {
	const plate = addCarPart(
		car,
		"CoastlineNumberPanel",
		new Vector3(2.2, 1.1, 0.14),
		start,
		new CFrame(0, 0.48, -5.15).mul(CFrame.Angles(0, math.rad(180), 0)),
		accentColor,
		Enum.Material.SmoothPlastic,
	);
	const surface = new Instance("SurfaceGui");
	surface.Name = "RacingNumber";
	surface.Face = Enum.NormalId.Front;
	surface.LightInfluence = 0;
	surface.Parent = plate;
	const numberLabel = new Instance("TextLabel");
	numberLabel.Size = UDim2.fromScale(1, 1);
	numberLabel.BackgroundTransparency = 1;
	numberLabel.Font = Enum.Font.GothamBlack;
	numberLabel.Text = plateNumber;
	numberLabel.TextColor3 = Color3.fromRGB(20, 44, 58);
	numberLabel.TextScaled = true;
	numberLabel.Parent = surface;
}

function addCage(car: Model, start: CFrame, accent: Color3): void {
	for (const x of [-2.7, 2.7]) {
		for (const z of [-1.1, 2.8]) {
			addCarPart(car, "BuggyRollBar", new Vector3(0.24, 2.7, 0.24), start, new CFrame(x, 2.75, z), accent, Enum.Material.Metal);
		}
		addCarPart(car, "BuggyRoofRail", new Vector3(0.24, 0.24, 4.1), start, new CFrame(x, 4.1, 0.85), accent, Enum.Material.Metal);
	}
	addCarPart(car, "BuggyCrossbar", new Vector3(5.6, 0.24, 0.24), start, new CFrame(0, 4.1, -1.1), accent, Enum.Material.Metal);
}

function buildBody(car: Model, start: CFrame, vehicle: VehicleSpec, bodyColor: Color3, accentColor: Color3, glassColor: Color3): void {
	addCarPart(car, "LowerChassis", new Vector3(8.1, 0.55, 13.1), start, new CFrame(0, -0.42, 0), Color3.fromRGB(19, 36, 51), Enum.Material.Metal);
	addCarPart(car, "WideSportBody", new Vector3(8.5, vehicle.style === "buggy" ? 1.45 : 1.15, 13.2), start, new CFrame(0, 0.35, 0), bodyColor, Enum.Material.SmoothPlastic);
	addCarPart(car, "SculptedHood", new Vector3(7.8, 0.48, 5.7), start, new CFrame(0, 0.99, -3.38), bodyColor, Enum.Material.SmoothPlastic);
	addCarPart(car, "HoodCenterStripe", new Vector3(0.5, 0.09, 5.1), start, new CFrame(0, 1.28, -3.28), accentColor, Enum.Material.Neon);
	addCarPart(car, "HoodSideStripeLeft", new Vector3(0.18, 0.08, 4.3), start, new CFrame(-2.75, 1.25, -3.45), Color3.fromRGB(255, 237, 179), Enum.Material.SmoothPlastic);
	addCarPart(car, "HoodSideStripeRight", new Vector3(0.18, 0.08, 4.3), start, new CFrame(2.75, 1.25, -3.45), Color3.fromRGB(255, 237, 179), Enum.Material.SmoothPlastic);
	addCarPart(car, "FrontNose", new Vector3(7.2, 0.42, 2.5), start, new CFrame(0, 0.77, -5.82), bodyColor, Enum.Material.SmoothPlastic);
	addCarPart(car, "FrontGrille", new Vector3(3.4, 0.52, 0.16), start, new CFrame(0, 0.26, -6.77), Color3.fromRGB(17, 35, 48), Enum.Material.Metal);
	addCarPart(car, "FrontBumper", new Vector3(8.1, 0.45, 0.68), start, new CFrame(0, -0.17, -6.61), Color3.fromRGB(23, 42, 55), Enum.Material.Metal);
	addCarPart(car, "FrontSplitter", new Vector3(8.6, 0.17, 1.25), start, new CFrame(0, -0.49, -6.33), accentColor, Enum.Material.Neon);
	for (const x of [-2.65, 2.65]) {
		const headlamp = addCarPart(car, "CrystalHeadlamp", new Vector3(1.82, 0.26, 0.2), start, new CFrame(x, 0.89, -6.5), Color3.fromRGB(255, 241, 192), Enum.Material.Neon);
		const lamp = new Instance("PointLight");
		lamp.Color = Color3.fromRGB(255, 226, 183);
		lamp.Range = 18;
		lamp.Brightness = 1.5;
		lamp.Shadows = false;
		lamp.Parent = headlamp;
	}
	addCarPart(car, "LowCabin", new Vector3(5.8, vehicle.style === "buggy" ? 1.2 : 1.55, 5.4), start, new CFrame(0, 1.73, 0.35), Color3.fromRGB(16, 42, 61), Enum.Material.SmoothPlastic);
	if (vehicle.style !== "roadster" && vehicle.style !== "buggy") {
		const windshield = addCarPart(car, "WraparoundWindshield", new Vector3(5.2, 1.12, 0.16), start, new CFrame(0, 2.38, -2.15).mul(CFrame.Angles(math.rad(-14), 0, 0)), glassColor, Enum.Material.Glass);
		windshield.Transparency = 0.16;
		windshield.Reflectance = 0.14;
		const rearGlass = addCarPart(car, "TaperedRearGlass", new Vector3(4.9, 1.04, 0.16), start, new CFrame(0, 2.41, 2.83).mul(CFrame.Angles(math.rad(14), 0, 0)), glassColor, Enum.Material.Glass);
		rearGlass.Transparency = 0.2;
		for (const x of [-2.92, 2.92]) {
			for (const z of [-0.58, 1.43]) {
				const sideGlass = addCarPart(car, "SmokedSideGlass", new Vector3(0.14, 0.9, 1.82), start, new CFrame(x, 2.29, z), glassColor, Enum.Material.Glass);
				sideGlass.Transparency = 0.2;
			}
		}
		addCarPart(car, "LowCoupeRoof", new Vector3(5.1, 0.4, 3.35), start, new CFrame(0, 3.02, 0.56), Color3.fromRGB(14, 51, 72), Enum.Material.Metal);
		addCarPart(car, "RoofStripe", new Vector3(0.58, 0.08, 3.08), start, new CFrame(0, 3.26, 0.56), accentColor, Enum.Material.Neon);
	} else if (vehicle.style === "buggy") {
		addCage(car, start, accentColor);
	} else {
		addCarPart(car, "RoadsterWindScreen", new Vector3(5.2, 0.68, 0.18), start, new CFrame(0, 2.13, -2.15).mul(CFrame.Angles(math.rad(-12), 0, 0)), glassColor, Enum.Material.Glass);
	}
	for (const x of [-2.92, 2.92]) {
		addCarPart(car, "CarbonSideSkirt", new Vector3(0.28, 0.35, 7.6), start, new CFrame(x * 1.32, -0.14, 0.24), accentColor, Enum.Material.Neon);
	}
	addCarPart(car, "RearDeck", new Vector3(7.6, 0.52, 2.3), start, new CFrame(0, 0.99, 5.35), bodyColor, Enum.Material.SmoothPlastic);
	addCarPart(car, "RearWing", new Vector3(vehicle.style === "gt" ? 8.6 : 7.9, 0.22, 0.5), start, new CFrame(0, vehicle.style === "gt" ? 1.88 : 1.63, 6.17), accentColor, Enum.Material.Neon);
	for (const x of [-2.8, 2.8]) {
		addCarPart(car, "WingSupport", new Vector3(0.22, 0.68, 0.24), start, new CFrame(x, 1.28, 6.02), Color3.fromRGB(24, 45, 59), Enum.Material.Metal);
		for (let segment = 0; segment < 3; segment += 1) {
			addCarPart(car, "SegmentedTailLight", new Vector3(0.62, 0.2, 0.18), start, new CFrame(x + (x < 0 ? 1 : -1) * segment * 0.72, 0.72, 6.7), Color3.fromRGB(255, 70, 103), Enum.Material.Neon);
		}
	}
	addCarPart(car, "RearBumper", new Vector3(8.2, 0.48, 0.7), start, new CFrame(0, -0.18, 6.55), Color3.fromRGB(21, 40, 56), Enum.Material.Metal);
	addCarPart(car, "RearDiffuser", new Vector3(7.5, 0.42, 1.18), start, new CFrame(0, -0.54, 6.28), accentColor, Enum.Material.Metal);
	const underGlow = addCarPart(car, "UnderGlow", new Vector3(6.4, 0.12, 8.8), start, new CFrame(0, -0.78, 0.3), accentColor, Enum.Material.Neon);
	underGlow.Transparency = 0.16;
	const underGlowLight = new Instance("PointLight");
	underGlowLight.Color = accentColor;
	underGlowLight.Range = 18;
	underGlowLight.Brightness = 1.1;
	underGlowLight.Shadows = false;
	underGlowLight.Parent = underGlow;
	addNumberPlate(car, start, accentColor, vehicle.id === defaultVehicleId ? "01" : "02");
}

export function createVehicle(cell: Model, origin: Vector3, vehicleId: VehicleId = defaultVehicleId): { car: Model; seat: Seat; wheels: WheelRig[] } {
	const vehicle = vehicleForId(vehicleId);
	const bodyColor = fromRgb(vehicle.body);
	const accentColor = fromRgb(vehicle.accent);
	const glassColor = fromRgb(vehicle.glass);
	const hubColor = fromRgb(vehicle.hub);
	const car = new Instance("Model");
	car.Name = "StreetRoyaleCar";
	car.SetAttribute("VehicleId", vehicle.id);
	car.Parent = cell;
	const start = new CFrame(origin.add(new Vector3(ParcelHopConfig.start.x, 2.5, ParcelHopConfig.start.z)));
	const root = createPart(
		car,
		"Root",
		new Vector3(9, 2, 14),
		start,
		bodyColor,
		Enum.Material.SmoothPlastic,
		false,
	);
	root.Transparency = 1;
	car.PrimaryPart = root;

	buildBody(car, start, vehicle, bodyColor, accentColor, glassColor);

	const wheels: WheelRig[] = [];
	for (const x of [-4.16, 4.16]) {
		for (const z of [-4.55, 4.55]) {
			wheels.push(createWheel(car, start, x, z, hubColor, accentColor));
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
