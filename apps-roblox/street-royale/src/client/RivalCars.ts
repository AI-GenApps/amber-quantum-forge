import { MissionRoutes, type Point, type RouteId, type RunPhase } from "../shared/ParcelHop";
import { MAX_RIVALS, RIVAL_INTERVAL } from "../shared/network-policy";
import { isVehicleId, vehicleForId, type VehicleId } from "../shared/vehicle-catalog";
import type { StreetRivalSnapshot } from "../shared/social";

type RivalModel = {
	model: Model;
	label: TextLabel;
	from: CFrame;
	to: CFrame;
	startedAt: number;
};

function isRouteId(value: unknown): value is RouteId {
	if (!typeIs(value, "string")) return false;
	for (const route of MissionRoutes) {
		if (route.id === value) return true;
	}
	return false;
}

function isRival(value: unknown): value is StreetRivalSnapshot {
	if (!typeIs(value, "table")) return false;
	const rival = value as Record<string, unknown>;
	const position = rival.position as Record<string, unknown> | undefined;
	return typeIs(rival.userId, "number") && typeIs(rival.name, "string") && isRouteId(rival.routeId) &&
		(rival.phase === "toPickup" || rival.phase === "toDropoff") &&
		typeIs(position, "table") && typeIs(position.x, "number") && typeIs(position.z, "number") &&
		typeIs(rival.yaw, "number") && typeIs(rival.progress, "number") && rival.progress >= 0 && rival.progress <= 1 &&
		isVehicleId(typeIs(rival.vehicleId, "string") ? rival.vehicleId : undefined);
}

function colorFromRgb(rgb: [number, number, number]): Color3 {
	return Color3.fromRGB(rgb[0], rgb[1], rgb[2]);
}

function addGhostPart(model: Model, name: string, size: Vector3, offset: CFrame, color: Color3, transparency: number): Part {
	const part = new Instance("Part");
	part.Name = name;
	part.Size = size;
	part.CFrame = offset;
	part.Color = color;
	part.Material = Enum.Material.SmoothPlastic;
	part.Transparency = transparency;
	part.Anchored = true;
	part.CanCollide = false;
	part.CanTouch = false;
	part.CanQuery = false;
	part.CastShadow = false;
	part.Parent = model;
	return part;
}

function createGhost(parent: Instance, vehicleId: VehicleId, name: string): RivalModel {
	const vehicle = vehicleForId(vehicleId);
	const body = colorFromRgb(vehicle.body);
	const accent = colorFromRgb(vehicle.accent);
	const model = new Instance("Model");
	model.Name = `Rival_${name}`;
	model.SetAttribute("VehicleId", vehicle.id);
	model.Parent = parent;
	const root = addGhostPart(model, "Root", new Vector3(8, 2, 13), new CFrame(), body, 1);
	model.PrimaryPart = root;
	addGhostPart(model, "Body", new Vector3(7.8, 1.1, 12.2), new CFrame(0, 0.35, 0), body, 0.38);
	addGhostPart(model, "Hood", new Vector3(7.1, 0.45, 4.7), new CFrame(0, 1.08, -3.2), body, 0.28);
	addGhostPart(model, "Stripe", new Vector3(0.42, 0.08, 5.3), new CFrame(0, 1.34, -2.7), accent, 0.22);
	if (vehicle.style !== "roadster") {
		addGhostPart(model, "Cabin", new Vector3(5.1, 1.4, 5), new CFrame(0, 1.62, 0.45), Color3.fromRGB(37, 66, 83), 0.34);
	}
	if (vehicle.style === "buggy") {
		for (const x of [-2.5, 2.5]) {
			for (const z of [-1, 2.5]) addGhostPart(model, "RollBar", new Vector3(0.2, 2.3, 0.2), new CFrame(x, 2.9, z), accent, 0.2);
		}
	} else {
		addGhostPart(model, "Roof", new Vector3(4.7, 0.32, 3.3), new CFrame(0, 2.75, 0.7), accent, 0.3);
	}
	const billboard = new Instance("BillboardGui");
	billboard.Name = "RivalTag";
	billboard.Size = UDim2.fromOffset(184, 38);
	billboard.StudsOffset = new Vector3(0, 4.8, 0);
	billboard.MaxDistance = 260;
	billboard.AlwaysOnTop = true;
	billboard.Adornee = root;
	billboard.Parent = root;
	const label = new Instance("TextLabel");
	label.Size = UDim2.fromScale(1, 1);
	label.BackgroundTransparency = 1;
	label.Font = Enum.Font.GothamBold;
	label.TextSize = 13;
	label.TextColor3 = Color3.fromRGB(255, 246, 228);
	label.TextStrokeColor3 = Color3.fromRGB(13, 29, 51);
	label.TextStrokeTransparency = 0.18;
	label.Text = name;
	label.Parent = billboard;
	const initial = model.GetPivot();
	return { model, label, from: initial, to: initial, startedAt: os.clock() };
}

function isActive(phase: RunPhase): boolean {
	return phase === "toPickup" || phase === "toDropoff";
}

export function createRivalCars(localUserId: number): { update: (payload: unknown) => void } {
	const Workspace = game.GetService("Workspace");
	const RunService = game.GetService("RunService");
	const rivals = new Map<number, RivalModel>();
	RunService.RenderStepped.Connect(() => {
		const now = os.clock();
		for (const [, rival] of rivals) {
			if (!rival.model.Parent) continue;
			const alpha = math.clamp((now - rival.startedAt) / RIVAL_INTERVAL, 0, 1);
			rival.model.PivotTo(rival.from.Lerp(rival.to, alpha));
		}
	});
	const update = (payload: unknown): void => {
		const cell = Workspace.FindFirstChild(`StreetRoyaleCell_${localUserId}`);
		if (!cell?.IsA("Model") || !typeIs(payload, "table")) return;
		let folder = cell.FindFirstChild("StreetRoyaleRivals");
		if (!folder) {
			folder = new Instance("Folder");
			folder.Name = "StreetRoyaleRivals";
			folder.Parent = cell;
		}
		const originValue = cell.GetAttribute("OriginX");
		const originX = typeIs(originValue, "number") ? originValue : 0;
		const now = os.clock();
		const seen = new Set<number>();
		let count = 0;
		for (const value of payload as unknown[]) {
			if (count >= MAX_RIVALS) break;
			if (!isRival(value) || !isActive(value.phase)) continue;
			count += 1;
			seen.add(value.userId);
			let rival = rivals.get(value.userId);
			let created = false;
			if (!rival || !rival.model.Parent || rival.model.GetAttribute("VehicleId") !== value.vehicleId) {
				rival?.model.Destroy();
				rival = createGhost(folder, value.vehicleId, value.name);
				rivals.set(value.userId, rival);
				created = true;
			}
			const position = value.position as Point;
			const target = new CFrame(originX + position.x, 2.5, position.z).mul(CFrame.Angles(0, value.yaw, 0));
			rival.from = created ? target : rival.model.GetPivot();
			rival.to = target;
			rival.startedAt = now;
			if (created) rival.model.PivotTo(target);
			rival.label.Text = `${value.name}  ·  ${math.floor(value.progress * 100)}%`;
		}
		for (const [userId, rival] of rivals) {
			if (!seen.has(userId)) {
				rival.model.Destroy();
				rivals.delete(userId);
			}
		}
	};
	return { update };
}
