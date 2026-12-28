import type { Point, RouteId, RunPhase } from "./ParcelHop";
import { MAX_RIVALS } from "./network-policy";
import type { VehicleId } from "./vehicle-catalog";

export type StreetRivalCandidate = {
	userId: number;
	name: string;
	routeId: RouteId;
	phase: RunPhase;
	position: Point;
	yaw: number;
	progress: number;
	vehicleId: VehicleId;
};

export type StreetRivalSnapshot = StreetRivalCandidate;

function isActive(phase: RunPhase): boolean {
	return phase === "toPickup" || phase === "toDropoff";
}

function precedes(left: StreetRivalCandidate, right: StreetRivalCandidate): boolean {
	return left.progress > right.progress || (left.progress === right.progress && left.userId < right.userId);
}

export function selectStreetRivals(
	candidates: readonly StreetRivalCandidate[],
	viewerUserId: number,
	routeId?: RouteId,
	limit = MAX_RIVALS,
): StreetRivalSnapshot[] {
	if (limit !== limit || limit - limit !== 0) return [];
	const flooredLimit = limit > 0 ? limit - (limit % 1) : 0;
	const cap = flooredLimit > MAX_RIVALS ? MAX_RIVALS : flooredLimit;
	const result: StreetRivalSnapshot[] = [];
	if (cap === 0) return result;
	for (const candidate of candidates) {
		if (candidate.userId === viewerUserId || !isActive(candidate.phase) || (routeId && candidate.routeId !== routeId)) continue;
		let index = 0;
		while (index < result.size() && !precedes(candidate, result[index])) index += 1;
		if (index >= cap) continue;
		result.push(candidate);
		for (let cursor = result.size() - 1; cursor > index; cursor -= 1) result[cursor] = result[cursor - 1];
		result[index] = candidate;
		if (result.size() > cap) result.pop();
	}
	return result;
}
