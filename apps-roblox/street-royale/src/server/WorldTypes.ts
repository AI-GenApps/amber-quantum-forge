export type Obstacle = {
	x: number;
	z: number;
	halfX: number;
	halfZ: number;
};

export type WorldMarker = {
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
	seat: Seat;
	obstacles: Obstacle[];
	pickupMarker: WorldMarker;
	dropoffMarker: WorldMarker;
};
