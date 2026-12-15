import { ParcelHopConfig, type Point } from "../shared/ParcelHop";

export type Obstacle = {
	x: number;
	z: number;
	halfX: number;
	halfZ: number;
};

export type WorldState = {
	cell: Model;
	origin: Vector3;
	car: Model;
	seat: Seat;
	obstacles: Obstacle[];
	pickupRing: Part;
	pickupPost: Part;
	dropoffRing: Part;
	dropoffPost: Part;
};

function createPart(
	parent: Instance,
	name: string,
	size: Vector3,
	cframe: CFrame,
	color: Color3,
	material: Enum.Material,
	canCollide: boolean,
	shape: Enum.PartType = Enum.PartType.Block,
): Part {
	const part = new Instance("Part");
	part.Name = name;
	part.Size = size;
	part.CFrame = cframe;
	part.Color = color;
	part.Material = material;
	part.Shape = shape;
	part.Anchored = true;
	part.CanCollide = canCollide;
	part.CanTouch = false;
	part.CanQuery = false;
	part.Parent = parent;
	return part;
}

function createBuilding(cell: Model, origin: Vector3, obstacles: Obstacle[], x: number, z: number, height: number, color: Color3): void {
	const size = new Vector3(38, height, 32);
	const building = createPart(
		cell,
		"CityBlock",
		size,
		new CFrame(origin.add(new Vector3(x, height / 2, z))),
		color,
		Enum.Material.SmoothPlastic,
		true,
	);
	building.CanQuery = true;
	obstacles.push({ x, z, halfX: size.X / 2, halfZ: size.Z / 2 });
}

function createMarker(
	cell: Model,
	origin: Vector3,
	name: string,
	localZ: number,
	labelText: string,
	color: Color3,
): { ring: Part; post: Part } {
	const ring = createPart(
		cell,
		`${name}Ring`,
		new Vector3(16, 1, 16),
		new CFrame(origin.add(new Vector3(0, 0.6, localZ))),
		color,
		Enum.Material.Neon,
		false,
		Enum.PartType.Cylinder,
	);
	const post = createPart(
		cell,
		`${name}Post`,
		new Vector3(1, 10, 1),
		new CFrame(origin.add(new Vector3(0, 5, localZ))),
		color,
		Enum.Material.Neon,
		false,
	);
	const billboard = new Instance("BillboardGui");
	billboard.Name = `${name}Label`;
	billboard.Size = UDim2.fromOffset(150, 40);
	billboard.StudsOffset = new Vector3(0, 3, 0);
	billboard.AlwaysOnTop = true;
	billboard.Parent = post;
	const text = new Instance("TextLabel");
	text.Size = UDim2.fromScale(1, 1);
	text.BackgroundColor3 = Color3.fromRGB(19, 24, 32);
	text.BackgroundTransparency = 0.15;
	text.TextColor3 = Color3.fromRGB(255, 255, 255);
	text.TextScaled = true;
	text.Font = Enum.Font.GothamBold;
	text.Text = labelText;
	text.Parent = billboard;
	const corner = new Instance("UICorner");
	corner.CornerRadius = new UDim(0, 8);
	corner.Parent = text;
	return { ring, post };
}

function createCar(cell: Model, origin: Vector3): { car: Model; seat: Seat } {
	const car = new Instance("Model");
	car.Name = "StreetRoyaleCar";
	car.Parent = cell;
	const startCFrame = new CFrame(origin.add(new Vector3(ParcelHopConfig.start.x, 2.5, ParcelHopConfig.start.z)));
	const root = createPart(
		car,
		"Root",
		new Vector3(9, 2, 14),
		startCFrame,
		Color3.fromRGB(204, 61, 42),
		Enum.Material.SmoothPlastic,
		false,
	);
	root.Transparency = 1;
	car.PrimaryPart = root;
	createPart(
		car,
		"Body",
		new Vector3(9, 2, 14),
		startCFrame,
		Color3.fromRGB(204, 61, 42),
		Enum.Material.SmoothPlastic,
		false,
	);
	createPart(
		car,
		"Cabin",
		new Vector3(6, 2.2, 6),
		startCFrame.mul(new CFrame(0, 2, 0.5)),
		Color3.fromRGB(31, 48, 61),
		Enum.Material.SmoothPlastic,
		false,
	);
	createPart(
		car,
		"Hood",
		new Vector3(7, 0.8, 4),
		startCFrame.mul(new CFrame(0, 1.1, -4.2)),
		Color3.fromRGB(223, 84, 61),
		Enum.Material.SmoothPlastic,
		false,
	);
	for (const x of [-4.2, 4.2]) {
		for (const z of [-4.5, 4.5]) {
			createPart(
				car,
				"Wheel",
				new Vector3(1.5, 3, 3),
				startCFrame.mul(new CFrame(x, -0.35, z)).mul(CFrame.Angles(0, 0, math.rad(90))),
				Color3.fromRGB(33, 35, 40),
				Enum.Material.SmoothPlastic,
				false,
				Enum.PartType.Cylinder,
			);
		}
	}
	const seat = new Instance("Seat");
	seat.Name = "DriverSeat";
	seat.Size = new Vector3(2, 1, 2);
	seat.CFrame = startCFrame.mul(new CFrame(0, 2.5, 0.3));
	seat.Anchored = true;
	seat.CanCollide = false;
	seat.CanTouch = false;
	seat.CanQuery = false;
	seat.Transparency = 1;
	seat.Parent = car;
	return { car, seat };
}

export function buildCell(slot: number, userId: number): WorldState {
	const cell = new Instance("Model");
	cell.Name = `StreetRoyaleCell_${userId}`;
	cell.SetAttribute("OwnerUserId", userId);
	cell.Parent = game.GetService("Workspace");
	const origin = new Vector3((slot - 1) * 600, 0, 0);
	const obstacles: Obstacle[] = [];
	createPart(
		cell,
		"GrassBlockout",
		new Vector3(380, 1, 380),
		new CFrame(origin.add(new Vector3(0, -0.55, 0))),
		Color3.fromRGB(91, 127, 82),
		Enum.Material.Grass,
		true,
	);
	createPart(
		cell,
		"MainRoad",
		new Vector3(56, 0.5, 360),
		new CFrame(origin.add(new Vector3(0, 0.2, 0))),
		Color3.fromRGB(48, 53, 61),
		Enum.Material.Asphalt,
		true,
	);
	for (const z of [80, -80]) {
		createPart(
			cell,
			"CrossStreet",
			new Vector3(300, 0.5, 38),
			new CFrame(origin.add(new Vector3(0, 0.21, z))),
			Color3.fromRGB(48, 53, 61),
			Enum.Material.Asphalt,
			true,
		);
	}
	for (const x of [-32, 32]) {
		createPart(
			cell,
			"Sidewalk",
			new Vector3(5, 0.55, 360),
			new CFrame(origin.add(new Vector3(x, 0.35, 0))),
			Color3.fromRGB(150, 151, 145),
			Enum.Material.Concrete,
			false,
		);
	}
	for (let index = 1; index <= 12; index += 1) {
		const z = 150 - (index - 1) * 26;
		createPart(
			cell,
			"CenterDash",
			new Vector3(1, 0.12, 10),
			new CFrame(origin.add(new Vector3(0, 0.52, z))),
			Color3.fromRGB(239, 213, 145),
			Enum.Material.SmoothPlastic,
			false,
		);
	}
	for (const x of [-82, 82]) {
		for (const z of [130, 20, -130]) {
			const color = (math.abs(x) + math.abs(z)) % 2 === 0
				? Color3.fromRGB(111, 125, 137)
				: Color3.fromRGB(145, 121, 97);
			createBuilding(cell, origin, obstacles, x, z, 25 + ((math.abs(z) % 3) * 8), color);
		}
	}
	const pickup = createMarker(cell, origin, "Pickup", ParcelHopConfig.pickup.z, "PARCEL", Color3.fromRGB(255, 190, 48));
	const dropoff = createMarker(cell, origin, "Dropoff", ParcelHopConfig.dropoff.z, "DELIVERY", Color3.fromRGB(74, 197, 131));
	const { car, seat } = createCar(cell, origin);
	return {
		cell,
		origin,
		car,
		seat,
		obstacles,
		pickupRing: pickup.ring,
		pickupPost: pickup.post,
		dropoffRing: dropoff.ring,
		dropoffPost: dropoff.post,
	};
}

export function moveCar(world: WorldState, position: Point, yaw: number): void {
	const target = new CFrame(world.origin.X + position.x, 2.5, world.origin.Z + position.z)
		.mul(CFrame.Angles(0, yaw, 0));
	world.car.PivotTo(target);
}

export function collides(world: WorldState, position: Point, halfWidth: number, halfLength: number): boolean {
	if (math.abs(position.x) > 165 || position.z < -170 || position.z > 165) {
		return true;
	}
	for (const obstacle of world.obstacles) {
		if (
			math.abs(position.x - obstacle.x) < obstacle.halfX + halfWidth &&
			math.abs(position.z - obstacle.z) < obstacle.halfZ + halfLength
		) {
			return true;
		}
	}
	return false;
}

export function setObjective(world: WorldState, phase: string): void {
	const pickupColor = phase === "toPickup" ? Color3.fromRGB(255, 190, 48) : Color3.fromRGB(94, 101, 104);
	const dropoffColor = phase === "toDropoff" ? Color3.fromRGB(74, 197, 131) : Color3.fromRGB(94, 101, 104);
	world.pickupRing.Color = pickupColor;
	world.pickupPost.Color = pickupColor;
	world.dropoffRing.Color = dropoffColor;
	world.dropoffPost.Color = dropoffColor;
}

export function sitPlayer(world: WorldState, character: Model): void {
	character.PivotTo(world.seat.CFrame.mul(new CFrame(0, 2.4, 0)));
	const humanoid = character.FindFirstChildOfClass("Humanoid");
	if (humanoid?.IsA("Humanoid")) {
		world.seat.Sit(humanoid);
	}
}
