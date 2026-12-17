import { MissionRoutes, ParcelHopConfig, type Point, type RouteId, type RunPhase } from "../shared/ParcelHop";
import { defaultVehicleId, type VehicleId } from "../shared/vehicle-catalog";
import { createMarker, showMarker } from "./MissionMarker";
import { buildDistrictBuildings } from "./WorldBuildings";
import { applyCoastalLighting, buildStreetscape } from "./WorldStreetscape";
import { createVehicle } from "./WorldVehicle";
import type { Obstacle, WorldMarker, WorldState } from "./WorldTypes";

export type { Obstacle, WorldState } from "./WorldTypes";

export function buildCell(slot: number, userId: number, vehicleId: VehicleId = defaultVehicleId): WorldState {
	applyCoastalLighting();
	const cell = new Instance("Model");
	cell.Name = `StreetRoyaleCell_${userId}`;
	cell.SetAttribute("OwnerUserId", userId);
	cell.SetAttribute("OriginX", (slot - 1) * 600);
	cell.Parent = game.GetService("Workspace");
	const origin = new Vector3((slot - 1) * 600, 0, 0);
	const obstacles: Obstacle[] = [];
	buildStreetscape(cell, origin);
	buildDistrictBuildings(cell, origin, obstacles);
	obstacles.push({ x: 0, z: -163, halfX: 22, halfZ: 1.5 });
	const pickupMarkers = new Map<RouteId, WorldMarker>();
	const dropoffMarkers = new Map<RouteId, WorldMarker>();
	for (const route of MissionRoutes) {
		const routeName = route.id;
		pickupMarkers.set(routeName, createMarker(cell, origin, `Pickup_${routeName}`, route, route.pickup, `${route.title}  /  PICKUP`, Color3.fromRGB(255, 190, 67)));
		dropoffMarkers.set(routeName, createMarker(cell, origin, `Dropoff_${routeName}`, route, route.dropoff, `${route.title}  /  DELIVERY`, Color3.fromRGB(72, 230, 175)));
	}
	const { car, seat, wheels } = createVehicle(cell, origin, vehicleId);
	const world = { cell, origin, car, vehicleId, seat, wheels, obstacles, pickupMarkers, dropoffMarkers };
	setObjective(world, "ready", MissionRoutes[0].id);
	return world;
}

export function setVehicle(world: WorldState, vehicleId: VehicleId): void {
	if (world.vehicleId === vehicleId) return;
	world.car.Destroy();
	const vehicle = createVehicle(world.cell, world.origin, vehicleId);
	world.car = vehicle.car;
	world.seat = vehicle.seat;
	world.wheels = vehicle.wheels;
	world.vehicleId = vehicleId;
	moveCar(world, ParcelHopConfig.start, 0);
}

export function moveCar(world: WorldState, position: Point, yaw: number, wheelSpin = 0, steer = 0, speed = 0): void {
	const roll = -steer * math.min(1, math.abs(speed) / 26) * 0.055;
	const target = new CFrame(world.origin.X + position.x, 2.5, world.origin.Z + position.z).mul(CFrame.Angles(0, yaw, roll));
	world.car.PivotTo(target);
	for (const wheel of world.wheels) {
		const steeringAngle = wheel.front ? -steer * 0.24 : 0;
		const wheelCFrame = target.mul(new CFrame(wheel.x, -0.45, wheel.z)).mul(CFrame.Angles(wheelSpin, steeringAngle, 0));
		for (const part of wheel.parts) {
			part.part.CFrame = wheelCFrame.mul(new CFrame(part.xOffset, 0, 0));
		}
	}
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

export function setObjective(world: WorldState, phase: RunPhase, routeId: RouteId): void {
	for (const [id, marker] of world.pickupMarkers) {
		showMarker(marker, phase === "toPickup" && id === routeId);
	}
	for (const [id, marker] of world.dropoffMarkers) {
		showMarker(marker, phase === "toDropoff" && id === routeId);
	}
}

export function sitPlayer(world: WorldState, character: Model): void {
	character.PivotTo(world.seat.CFrame.mul(new CFrame(0, 2.4, 0)));
	const humanoid = character.FindFirstChildOfClass("Humanoid");
	if (humanoid?.IsA("Humanoid")) {
		world.seat.Sit(humanoid);
	}
}
