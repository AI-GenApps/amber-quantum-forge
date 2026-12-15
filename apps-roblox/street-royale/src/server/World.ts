import { ParcelHopConfig, type Point, type RunPhase } from "../shared/ParcelHop";
import { createMarker, showMarker } from "./MissionMarker";
import { buildDistrictBuildings } from "./WorldBuildings";
import { applyCoastalLighting, buildStreetscape } from "./WorldStreetscape";
import { createVehicle } from "./WorldVehicle";
import type { Obstacle, WorldState } from "./WorldTypes";

export type { Obstacle, WorldState } from "./WorldTypes";

export function buildCell(slot: number, userId: number): WorldState {
	applyCoastalLighting();
	const cell = new Instance("Model");
	cell.Name = `StreetRoyaleCell_${userId}`;
	cell.SetAttribute("OwnerUserId", userId);
	cell.Parent = game.GetService("Workspace");
	const origin = new Vector3((slot - 1) * 600, 0, 0);
	const obstacles: Obstacle[] = [];
	buildStreetscape(cell, origin);
	buildDistrictBuildings(cell, origin, obstacles);
	obstacles.push({ x: 0, z: -163, halfX: 22, halfZ: 1.5 });
	const pickupMarker = createMarker(cell, origin, "Pickup", ParcelHopConfig.pickup.z, "PARCEL PICKUP", Color3.fromRGB(255, 190, 67));
	const dropoffMarker = createMarker(cell, origin, "Dropoff", ParcelHopConfig.dropoff.z, "DELIVER PARCEL", Color3.fromRGB(72, 230, 175));
	const { car, seat } = createVehicle(cell, origin);
	const world = { cell, origin, car, seat, obstacles, pickupMarker, dropoffMarker };
	setObjective(world, "ready");
	return world;
}

export function moveCar(world: WorldState, position: Point, yaw: number): void {
	const target = new CFrame(world.origin.X + position.x, 2.5, world.origin.Z + position.z).mul(CFrame.Angles(0, yaw, 0));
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

export function setObjective(world: WorldState, phase: RunPhase): void {
	showMarker(world.pickupMarker, phase === "toPickup");
	showMarker(world.dropoffMarker, phase === "toDropoff");
}

export function sitPlayer(world: WorldState, character: Model): void {
	character.PivotTo(world.seat.CFrame.mul(new CFrame(0, 2.4, 0)));
	const humanoid = character.FindFirstChildOfClass("Humanoid");
	if (humanoid?.IsA("Humanoid")) {
		world.seat.Sit(humanoid);
	}
}
