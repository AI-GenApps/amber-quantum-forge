import { createPart, createSurfaceSign } from "./WorldGeometry";
import type { Obstacle } from "./WorldTypes";

type BuildingStyle = {
	x: number;
	z: number;
	height: number;
	color: Color3;
	accent: Color3;
	sign: string;
};

const buildingStyles: BuildingStyle[] = [
	{ x: -66, z: 130, height: 31, color: Color3.fromRGB(238, 113, 93), accent: Color3.fromRGB(255, 203, 105), sign: "PIER CAFE" },
	{ x: 66, z: 130, height: 35, color: Color3.fromRGB(34, 151, 160), accent: Color3.fromRGB(255, 193, 94), sign: "SURF SHOP" },
	{ x: -66, z: 20, height: 29, color: Color3.fromRGB(235, 173, 79), accent: Color3.fromRGB(212, 80, 89), sign: "SUNSET DINER" },
	{ x: 66, z: 20, height: 39, color: Color3.fromRGB(133, 93, 166), accent: Color3.fromRGB(245, 129, 150), sign: "NEON ARCADE" },
	{ x: -66, z: -70, height: 36, color: Color3.fromRGB(222, 117, 126), accent: Color3.fromRGB(255, 197, 103), sign: "TIDELINE HOTEL" },
	{ x: 66, z: -70, height: 32, color: Color3.fromRGB(73, 145, 170), accent: Color3.fromRGB(255, 203, 118), sign: "BOARDWALK BAR" },
	{ x: -66, z: -130, height: 34, color: Color3.fromRGB(65, 134, 185), accent: Color3.fromRGB(255, 197, 103), sign: "MARINA CLUB" },
	{ x: 66, z: -130, height: 30, color: Color3.fromRGB(87, 155, 112), accent: Color3.fromRGB(255, 225, 131), sign: "COAST MARKET" },
];

function makeWindow(parent: Model, origin: Vector3, x: number, y: number, z: number, accent: Color3): void {
	const frame = createPart(
		parent,
		"WindowFrame",
		new Vector3(5.7, 4.8, 0.35),
		new CFrame(origin.add(new Vector3(x, y, z))),
		accent,
		Enum.Material.SmoothPlastic,
		false,
	);
	const glass = createPart(
		parent,
		"OceanGlass",
		new Vector3(4.9, 4, 0.12),
		frame.CFrame.mul(new CFrame(0, 0, -0.23)),
		Color3.fromRGB(255, 186, 129),
		Enum.Material.Neon,
		false,
	);
	glass.Transparency = 0.13;
}

function makeSideWindow(cell: Model, origin: Vector3, x: number, y: number, z: number, accent: Color3, yaw: number): void {
	const frame = createPart(
		cell,
		"RoadsideWindowFrame",
		new Vector3(5.4, 4.7, 0.35),
		new CFrame(origin.add(new Vector3(x, y, z))).mul(CFrame.Angles(0, yaw, 0)),
		accent,
		Enum.Material.SmoothPlastic,
		false,
	);
	const glass = createPart(
		cell,
		"RoadsideOceanGlass",
		new Vector3(4.6, 3.9, 0.12),
		frame.CFrame.mul(new CFrame(0, 0, -0.23)),
		Color3.fromRGB(255, 186, 129),
		Enum.Material.Neon,
		false,
	);
	glass.Transparency = 0.13;
}

function makeBuilding(cell: Model, origin: Vector3, style: BuildingStyle, obstacles: Obstacle[]): void {
	const width = 38;
	const depth = 32;
	const front = style.z - depth / 2 - 0.24;
	const body = createPart(
		cell,
		"BoardwalkBuilding",
		new Vector3(width, style.height, depth),
		new CFrame(origin.add(new Vector3(style.x, style.height / 2, style.z))),
		style.color,
		Enum.Material.SmoothPlastic,
		true,
	);
	createPart(
		cell,
		"GroundFloorStorefront",
		new Vector3(width + 0.4, 5.5, depth + 0.2),
		body.CFrame.mul(new CFrame(0, -style.height / 2 + 3, 0)),
		style.accent,
		Enum.Material.SmoothPlastic,
		true,
	);
	createPart(
		cell,
		"Roofline",
		new Vector3(width + 2, 1.2, depth + 2),
		body.CFrame.mul(new CFrame(0, style.height / 2 + 0.2, 0)),
		style.accent,
		Enum.Material.Slate,
		true,
	);
	createPart(
		cell,
		"ShopAwning",
		new Vector3(31, 1, 3),
		new CFrame(origin.add(new Vector3(style.x, 6.4, front - 1.2))),
		style.accent,
		Enum.Material.SmoothPlastic,
		false,
	);
	createPart(
		cell,
		"StorefrontGlass",
		new Vector3(26, 3.8, 0.16),
		new CFrame(origin.add(new Vector3(style.x, 2.7, front - 0.12))),
		Color3.fromRGB(48, 90, 106),
		Enum.Material.Glass,
		false,
	).Transparency = 0.12;
	for (const edge of [-17, 17]) {
		createPart(
			cell,
			"FacadePillar",
			new Vector3(1.6, style.height - 7, 1.4),
			new CFrame(origin.add(new Vector3(style.x + edge, (style.height + 5) / 2, front + 0.3))),
			style.accent,
			Enum.Material.SmoothPlastic,
			false,
		);
	}
	for (const y of [10, 16, 22]) {
		if (y + 4 < style.height - 3) {
			for (const x of [-10, 0, 10]) {
				makeWindow(cell, origin, style.x + x, y, front - 0.18, style.accent);
			}
		}
	}
	const sign = createPart(
		cell,
		"DistrictShopSign",
		new Vector3(26, 3.4, 0.8),
		new CFrame(origin.add(new Vector3(style.x, style.height - 5, front - 0.55))),
		Color3.fromRGB(26, 47, 63),
		Enum.Material.SmoothPlastic,
		false,
	);
	createPart(
		cell,
		"SignGlow",
		new Vector3(28, 0.24, 0.9),
		new CFrame(origin.add(new Vector3(style.x, style.height - 6.8, front - 0.6))),
		style.accent,
		Enum.Material.Neon,
		false,
	);
	createSurfaceSign(sign, style.sign, style.accent);
	const streetSide = style.x < 0 ? 1 : -1;
	const sideYaw = streetSide > 0 ? -math.rad(90) : math.rad(90);
	const sideFace = style.x + streetSide * (width / 2 + 0.08);
	for (const y of [10, 16, 22]) {
		if (y + 4 < style.height - 3) {
			for (const zOffset of [-8, 0, 8]) {
				makeSideWindow(cell, origin, sideFace, y, style.z + zOffset, style.accent, sideYaw);
			}
		}
	}
	const sideSign = createPart(
		cell,
		"RoadsideShopSign",
		new Vector3(25, 3.4, 0.8),
		new CFrame(origin.add(new Vector3(sideFace + streetSide * 0.5, style.height - 5, style.z))).mul(CFrame.Angles(0, sideYaw, 0)),
		Color3.fromRGB(26, 47, 63),
		Enum.Material.SmoothPlastic,
		false,
	);
	createSurfaceSign(sideSign, style.sign, style.accent);
	createPart(
		cell,
		"RoadsideSignGlow",
		new Vector3(27, 0.24, 0.9),
		new CFrame(origin.add(new Vector3(sideFace + streetSide * 0.55, style.height - 6.8, style.z))).mul(CFrame.Angles(0, sideYaw, 0)),
		style.accent,
		Enum.Material.Neon,
		false,
	);
	createPart(
		cell,
		"RoadsideAwning",
		new Vector3(30, 1, 3),
		new CFrame(origin.add(new Vector3(sideFace + streetSide * 1.35, 6.4, style.z))).mul(CFrame.Angles(0, sideYaw, 0)),
		style.accent,
		Enum.Material.SmoothPlastic,
		false,
	);
	const sideStorefront = createPart(
		cell,
		"RoadsideStorefrontGlass",
		new Vector3(25, 3.8, 0.16),
		new CFrame(origin.add(new Vector3(sideFace + streetSide * 0.2, 2.7, style.z))).mul(CFrame.Angles(0, sideYaw, 0)),
		Color3.fromRGB(48, 90, 106),
		Enum.Material.Glass,
		false,
	);
	sideStorefront.Transparency = 0.12;
	createPart(
		cell,
		"RoofVent",
		new Vector3(7, 2.2, 6),
		body.CFrame.mul(new CFrame(10, style.height / 2 + 1.8, 2)),
		Color3.fromRGB(78, 101, 114),
		Enum.Material.Metal,
		false,
	);
	obstacles.push({ x: style.x, z: style.z, halfX: width / 2, halfZ: depth / 2 });
}

export function buildDistrictBuildings(cell: Model, origin: Vector3, obstacles: Obstacle[]): void {
	for (const style of buildingStyles) {
		makeBuilding(cell, origin, style, obstacles);
	}
}
