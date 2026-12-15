import { createPart } from "./WorldGeometry";
import type { WorldMarker } from "./WorldTypes";
import type { MissionRoute, Point } from "../shared/ParcelHop";

export function createMarker(
	cell: Model,
	origin: Vector3,
	name: string,
	route: MissionRoute,
	point: Point,
	labelText: string,
	color: Color3,
): WorldMarker {
	const markerPoint = new CFrame(origin.add(new Vector3(point.x, 0.52, point.z)));
	const ring = createPart(
		cell,
		`${name}GlowRing`,
		new Vector3(0.45, 16, 16),
		markerPoint.mul(CFrame.Angles(0, 0, math.rad(90))),
		color,
		Enum.Material.Neon,
		false,
		Enum.PartType.Cylinder,
	);
	const center = createPart(
		cell,
		`${name}RingCenter`,
		new Vector3(0.5, 11.4, 11.4),
		markerPoint.mul(new CFrame(0, 0.1, 0)).mul(CFrame.Angles(0, 0, math.rad(90))),
		Color3.fromRGB(56, 78, 91),
		Enum.Material.Asphalt,
		false,
		Enum.PartType.Cylinder,
	);
	const beacon = createPart(
		cell,
		`${name}Beacon`,
		new Vector3(1.2, 11, 1.2),
		new CFrame(origin.add(new Vector3(point.x, 5.8, point.z))),
		color,
		Enum.Material.Neon,
		false,
	);
	const crown = createPart(
		cell,
		`${name}BeaconCrown`,
		new Vector3(2.4, 2.4, 2.4),
		new CFrame(origin.add(new Vector3(point.x, 11.8, point.z))),
		color,
		Enum.Material.Neon,
		false,
		Enum.PartType.Ball,
	);
	const billboard = new Instance("BillboardGui");
	billboard.Name = `${name}Label`;
	billboard.Size = UDim2.fromOffset(220, 46);
	billboard.StudsOffset = new Vector3(0, 8, 0);
	billboard.AlwaysOnTop = true;
	billboard.MaxDistance = 320;
	billboard.Parent = beacon;
	const text = new Instance("TextLabel");
	text.Size = UDim2.fromScale(1, 1);
	text.BackgroundColor3 = Color3.fromRGB(16, 39, 56);
	text.BackgroundTransparency = 0.08;
	text.TextColor3 = Color3.fromRGB(255, 250, 235);
	text.TextStrokeTransparency = 0.65;
	text.TextScaled = true;
	text.Font = Enum.Font.GothamBlack;
	text.Text = labelText;
	text.Parent = billboard;
	const corner = new Instance("UICorner");
	corner.CornerRadius = new UDim(0, 10);
	corner.Parent = text;
	const stroke = new Instance("UIStroke");
	stroke.Color = color;
	stroke.Thickness = 2;
	stroke.Parent = text;
	const light = new Instance("PointLight");
	light.Color = color;
	light.Range = 24;
	light.Brightness = 0.8;
	light.Shadows = false;
	light.Parent = crown;
	return { routeId: route.id, ring, center, beacon, crown, label: billboard, light, color };
}

export function showMarker(marker: WorldMarker, visible: boolean): void {
	marker.ring.Transparency = visible ? 0.08 : 1;
	marker.center.Transparency = visible ? 0 : 1;
	marker.beacon.Transparency = visible ? 0.1 : 1;
	marker.crown.Transparency = visible ? 0 : 1;
	marker.label.Enabled = visible;
	marker.light.Enabled = visible;
}
