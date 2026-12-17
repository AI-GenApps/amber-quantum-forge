export type VehicleId = "coastal-coupe" | "sunset-roadster" | "marina-gt" | "boardwalk-buggy" | "pier-classic";
export type VehicleStyle = "coupe" | "roadster" | "gt" | "buggy" | "classic";

export type VehicleSpec = {
	id: VehicleId;
	name: string;
	style: VehicleStyle;
	body: [number, number, number];
	accent: [number, number, number];
	glass: [number, number, number];
	hub: [number, number, number];
	acceleration: number;
	topSpeed: number;
	steering: number;
};

export const defaultVehicleId: VehicleId = "coastal-coupe";

export const vehicleCatalog: readonly VehicleSpec[] = [
	{
		id: "coastal-coupe",
		name: "Coastal Coupe",
		style: "coupe",
		body: [15, 179, 212],
		accent: [255, 174, 77],
		glass: [62, 115, 145],
		hub: [255, 172, 74],
		acceleration: 19,
		topSpeed: 23,
		steering: 1.7,
	},
	{
		id: "sunset-roadster",
		name: "Sunset Roadster",
		style: "roadster",
		body: [246, 113, 92],
		accent: [255, 213, 132],
		glass: [108, 164, 177],
		hub: [240, 221, 189],
		acceleration: 21,
		topSpeed: 22,
		steering: 1.92,
	},
	{
		id: "marina-gt",
		name: "Marina GT",
		style: "gt",
		body: [48, 123, 171],
		accent: [96, 237, 196],
		glass: [57, 102, 130],
		hub: [126, 223, 212],
		acceleration: 18,
		topSpeed: 26,
		steering: 1.56,
	},
	{
		id: "boardwalk-buggy",
		name: "Boardwalk Buggy",
		style: "buggy",
		body: [118, 153, 95],
		accent: [255, 197, 87],
		glass: [63, 99, 92],
		hub: [211, 183, 124],
		acceleration: 22,
		topSpeed: 20,
		steering: 1.82,
	},
	{
		id: "pier-classic",
		name: "Pier Classic",
		style: "classic",
		body: [231, 219, 184],
		accent: [204, 104, 96],
		glass: [93, 125, 141],
		hub: [183, 164, 130],
		acceleration: 17,
		topSpeed: 24,
		steering: 1.62,
	},
];

export function vehicleForId(id: string | undefined): VehicleSpec {
	for (const vehicle of vehicleCatalog) {
		if (vehicle.id === id) return vehicle;
	}
	return vehicleCatalog[0];
}

export function isVehicleId(id: string | undefined): id is VehicleId {
	for (const vehicle of vehicleCatalog) {
		if (vehicle.id === id) return true;
	}
	return false;
}
