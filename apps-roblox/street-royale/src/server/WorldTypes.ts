import type { RouteId } from "../shared/ParcelHop";
import type { VehicleId } from "../shared/vehicle-catalog";

export type Obstacle = {
	x: number;
	z: number;
	halfX: number;
	halfZ: number;
};

export type WheelRig = {
	parts: { part: Part; xOffset: number }[];
	x: number;
	z: number;
	front: boolean;
};

export type WorldMarker = {
	routeId: RouteId;
	ring: Part;
	center: Part;
	beacon: Part;
	crown: Part;
	label: BillboardGui;
	light: PointLight;
	color: Color3;
};

export type WorldState = {
	cell: Model;
	origin: Vector3;
	car: Model;
	vehicleId: VehicleId;
	seat: Seat;
	wheels: WheelRig[];
	obstacles: Obstacle[];
	pickupMarkers: Map<RouteId, WorldMarker>;
	dropoffMarkers: Map<RouteId, WorldMarker>;
};
