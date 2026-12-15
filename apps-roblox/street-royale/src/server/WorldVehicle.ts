import { ParcelHopConfig } from "../shared/ParcelHop";
import { createPart } from "./WorldGeometry";

export function createVehicle(cell: Model, origin: Vector3): { car: Model; seat: Seat } {
	const car = new Instance("Model");
	car.Name = "StreetRoyaleCar";
	car.Parent = cell;
	const startCFrame = new CFrame(origin.add(new Vector3(ParcelHopConfig.start.x, 2.5, ParcelHopConfig.start.z)));
	const root = createPart(
		car,
		"Root",
		new Vector3(9, 2, 14),
		startCFrame,
		Color3.fromRGB(14, 186, 220),
		Enum.Material.SmoothPlastic,
		false,
	);
	root.Transparency = 1;
	car.PrimaryPart = root;

	createPart(car, "LowerChassis", new Vector3(7.8, 0.7, 12.8), startCFrame.mul(new CFrame(0, -0.4, 0)), Color3.fromRGB(22, 41, 55), Enum.Material.Metal, false);
	createPart(car, "SportBody", new Vector3(8.2, 1.45, 13.4), startCFrame.mul(new CFrame(0, 0.42, 0)), Color3.fromRGB(13, 191, 225), Enum.Material.SmoothPlastic, false);
	createPart(car, "Hood", new Vector3(7.5, 0.55, 5.5), startCFrame.mul(new CFrame(0, 1.08, -3.45)), Color3.fromRGB(20, 206, 235), Enum.Material.SmoothPlastic, false);
	createPart(car, "FrontNose", new Vector3(6.8, 0.42, 2.6), startCFrame.mul(new CFrame(0, 0.93, -5.72)), Color3.fromRGB(14, 177, 218), Enum.Material.SmoothPlastic, false);
	createPart(car, "FrontBumper", new Vector3(7.8, 0.42, 0.7), startCFrame.mul(new CFrame(0, -0.22, -6.65)), Color3.fromRGB(27, 45, 60), Enum.Material.Metal, false);
	createPart(car, "FrontSplitter", new Vector3(8.2, 0.18, 1.2), startCFrame.mul(new CFrame(0, -0.52, -6.35)), Color3.fromRGB(243, 128, 61), Enum.Material.Neon, false);
	createPart(car, "RacingStripe", new Vector3(0.72, 0.14, 10.8), startCFrame.mul(new CFrame(0, 1.39, -1.2)), Color3.fromRGB(255, 166, 67), Enum.Material.Neon, false);
	createPart(car, "HoodVent", new Vector3(2.2, 0.14, 0.8), startCFrame.mul(new CFrame(0, 1.41, -3.75)), Color3.fromRGB(252, 235, 183), Enum.Material.Metal, false);
	createPart(car, "Grille", new Vector3(3.2, 0.6, 0.16), startCFrame.mul(new CFrame(0, 0.3, -6.73)), Color3.fromRGB(20, 37, 52), Enum.Material.Metal, false);
	for (const x of [-2.55, 2.55]) {
		createPart(car, "Headlamp", new Vector3(1.65, 0.3, 0.22), startCFrame.mul(new CFrame(x, 0.88, -6.56)), Color3.fromRGB(255, 239, 171), Enum.Material.Neon, false);
		createPart(car, "Taillamp", new Vector3(1.65, 0.34, 0.22), startCFrame.mul(new CFrame(x, 0.82, 6.65)), Color3.fromRGB(255, 77, 88), Enum.Material.Neon, false);
	}

	createPart(car, "Cabin", new Vector3(5.8, 2.1, 5.8), startCFrame.mul(new CFrame(0, 2.03, 0.35)), Color3.fromRGB(12, 45, 65), Enum.Material.SmoothPlastic, false);
	const windshield = createPart(car, "PanoramicWindshield", new Vector3(5.15, 1.35, 0.18), startCFrame.mul(new CFrame(0, 2.65, -2.22)).mul(CFrame.Angles(math.rad(-12), 0, 0)), Color3.fromRGB(138, 220, 230), Enum.Material.Glass, false);
	windshield.Transparency = 0.2;
	windshield.Reflectance = 0.08;
	const rearGlass = createPart(car, "RearGlass", new Vector3(4.7, 1.15, 0.18), startCFrame.mul(new CFrame(0, 2.7, 2.83)).mul(CFrame.Angles(math.rad(12), 0, 0)), Color3.fromRGB(81, 164, 192), Enum.Material.Glass, false);
	rearGlass.Transparency = 0.22;
	createPart(car, "CoupeRoof", new Vector3(5.35, 0.58, 3.8), startCFrame.mul(new CFrame(0, 3.27, 0.55)), Color3.fromRGB(13, 58, 78), Enum.Material.Metal, false);
	createPart(car, "RoofStripe", new Vector3(0.72, 0.08, 3.5), startCFrame.mul(new CFrame(0, 3.59, 0.55)), Color3.fromRGB(255, 166, 67), Enum.Material.Neon, false);
	for (const x of [-2.96, 2.96]) {
		for (const z of [-0.7, 1.35]) {
			const sideGlass = createPart(car, "SideWindow", new Vector3(0.14, 1.1, 1.85), startCFrame.mul(new CFrame(x, 2.72, z)), Color3.fromRGB(116, 211, 227), Enum.Material.Glass, false);
			sideGlass.Transparency = 0.18;
		}
		createPart(car, "SideSkirt", new Vector3(0.3, 0.52, 7.2), startCFrame.mul(new CFrame(x * 1.27, -0.12, 0.2)), Color3.fromRGB(248, 130, 57), Enum.Material.Neon, false);
	}
	createPart(car, "RearDeck", new Vector3(7.4, 0.45, 2.2), startCFrame.mul(new CFrame(0, 1.13, 5.35)), Color3.fromRGB(12, 180, 215), Enum.Material.SmoothPlastic, false);
	createPart(car, "SpoilerWing", new Vector3(8.8, 0.3, 0.75), startCFrame.mul(new CFrame(0, 2.08, 6.22)), Color3.fromRGB(252, 144, 63), Enum.Material.Neon, false);
	for (const x of [-3, 3]) {
		createPart(car, "SpoilerMount", new Vector3(0.25, 1.3, 0.28), startCFrame.mul(new CFrame(x, 1.45, 5.96)), Color3.fromRGB(22, 45, 58), Enum.Material.Metal, false);
	}
	for (const x of [-4.1, 4.1]) {
		for (const z of [-4.5, 4.5]) {
			createPart(car, "SportTire", new Vector3(1.4, 3.1, 3.1), startCFrame.mul(new CFrame(x, -0.45, z)), Color3.fromRGB(23, 31, 39), Enum.Material.Rubber, false, Enum.PartType.Cylinder);
			createPart(car, "AlloyHub", new Vector3(0.18, 1.64, 1.64), startCFrame.mul(new CFrame(x < 0 ? x - 0.72 : x + 0.72, -0.45, z)), Color3.fromRGB(246, 171, 72), Enum.Material.Metal, false, Enum.PartType.Cylinder);
		}
	}
	createPart(car, "UnderGlow", new Vector3(6.2, 0.15, 8.6), startCFrame.mul(new CFrame(0, -0.82, 0.3)), Color3.fromRGB(64, 230, 247), Enum.Material.Neon, false).Transparency = 0.18;

	const seat = new Instance("Seat");
	seat.Name = "DriverSeat";
	seat.Size = new Vector3(2, 1, 2);
	seat.CFrame = startCFrame.mul(new CFrame(0, 1.18, 0.3));
	seat.Anchored = true;
	seat.CanCollide = false;
	seat.CanTouch = false;
	seat.CanQuery = false;
	seat.Transparency = 1;
	seat.Parent = car;
	return { car, seat };
}
