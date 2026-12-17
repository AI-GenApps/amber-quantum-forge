export type Point = { x: number; z: number };

export type RunPhase = "ready" | "toPickup" | "toDropoff" | "complete" | "failed";
export type RouteId = "boardwalk" | "marina" | "pier" | "lighthouse" | "seaglass" | "festival";

export type MissionRoute = {
	id: RouteId;
	title: string;
	pickup: Point;
	dropoff: Point;
	timeLimit: number;
	maxDamage: number;
	pickupRadius: number;
	dropoffRadius: number;
};

export const MissionRoutes: readonly MissionRoute[] = [
	{
		id: "boardwalk",
		title: "Boardwalk Sprint",
		pickup: { x: 0, z: 0 },
		dropoff: { x: 0, z: -140 },
		timeLimit: 80,
		maxDamage: 3,
		pickupRadius: 15,
		dropoffRadius: 16,
	},
	{
		id: "marina",
		title: "Marina Switchback",
		pickup: { x: 20, z: 12 },
		dropoff: { x: -20, z: -142 },
		timeLimit: 78,
		maxDamage: 3,
		pickupRadius: 15,
		dropoffRadius: 16,
	},
	{
		id: "pier",
		title: "Pier Dash",
		pickup: { x: 0, z: -18 },
		dropoff: { x: 0, z: -154 },
		timeLimit: 74,
		maxDamage: 3,
		pickupRadius: 14,
		dropoffRadius: 15,
	},
	{
		id: "lighthouse",
		title: "Lighthouse Loop",
		pickup: { x: -18, z: 24 },
		dropoff: { x: 18, z: -136 },
		timeLimit: 77,
		maxDamage: 3,
		pickupRadius: 15,
		dropoffRadius: 16,
	},
	{
		id: "seaglass",
		title: "Sea Glass Run",
		pickup: { x: 16, z: -5 },
		dropoff: { x: -16, z: -132 },
		timeLimit: 76,
		maxDamage: 3,
		pickupRadius: 14,
		dropoffRadius: 15,
	},
	{
		id: "festival",
		title: "Pier Festival Dash",
		pickup: { x: -20, z: 6 },
		dropoff: { x: 20, z: -146 },
		timeLimit: 79,
		maxDamage: 3,
		pickupRadius: 15,
		dropoffRadius: 16,
	},
] as const;

export function missionForRoute(routeId: RouteId): MissionRoute {
	for (const route of MissionRoutes) {
		if (route.id === routeId) {
			return route;
		}
	}
	return MissionRoutes[0];
}

export function missionForRunNumber(runNumber: number): MissionRoute {
	const normalized = runNumber < 0 ? 0 : runNumber;
	const index = (normalized - normalized % 1) % MissionRoutes.size();
	return MissionRoutes[index];
}

export type Run = {
	phase: RunPhase;
	routeId: RouteId;
	startedAt: number;
	damage: number;
	stars: number;
	reward: number;
	finishedAt?: number;
	reason?: "time_limit" | "damage_limit";
};

export type RunStatus = {
	phase: RunPhase;
	routeId: RouteId;
	routeTitle: string;
	timeLimit: number;
	timeLeft: number;
	damage: number;
	stars: number;
	reward: number;
	reason?: "time_limit" | "damage_limit";
};

export const ParcelHopConfig = {
	timeLimit: MissionRoutes[0].timeLimit,
	maxDamage: MissionRoutes[0].maxDamage,
	start: { x: 0, z: 130 },
} as const;

function clamp(value: number, low: number, high: number): number {
	if (value < low) {
		return low;
	}
	return value > high ? high : value;
}

function max(left: number, right: number): number {
	return left > right ? left : right;
}

export function sanitizeControl(value: number): number {
	if (value !== value) {
		return 0;
	}
	return clamp(value, -1, 1);
}

export function newRun(now: number, runNumber = 0): Run {
	return {
		phase: "toPickup",
		routeId: missionForRunNumber(runNumber).id,
		startedAt: now,
		damage: 0,
		stars: 0,
		reward: 0,
	};
}

export function timeLeft(run: Run, now: number): number {
	const effectiveNow = run.finishedAt ?? now;
	const route = missionForRoute(run.routeId);
	return max(0, route.timeLimit - max(0, effectiveNow - run.startedAt));
}

export function starsFor(remaining: number, damage: number, routeId: RouteId = "boardwalk"): { stars: number; reward: number } {
	const route = missionForRoute(routeId);
	if (damage <= 1 && remaining >= route.timeLimit * 0.78) {
		return { stars: 3, reward: 96 };
	}
	if (damage <= 2 && remaining >= route.timeLimit * 0.7375) {
		return { stars: 2, reward: 64 };
	}
	if (damage <= route.maxDamage) {
		return { stars: 1, reward: 40 };
	}
	return { stars: 0, reward: 0 };
}

export function addDamage(run: Run, now: number): Run {
	if (run.phase !== "toPickup" && run.phase !== "toDropoff") {
		return run;
	}
	const damage = run.damage + 1;
	return damage > missionForRoute(run.routeId).maxDamage
		? { ...run, phase: "failed", damage, reason: "damage_limit", finishedAt: now }
		: { ...run, damage };
}

function crosses(from: Point, to: Point, target: Point, radius: number): boolean {
	const dx = to.x - from.x;
	const dz = to.z - from.z;
	const lengthSquared = dx * dx + dz * dz;
	const projection = lengthSquared > 0
		? clamp(((target.x - from.x) * dx + (target.z - from.z) * dz) / lengthSquared, 0, 1)
		: 0;
	const offsetX = from.x + dx * projection - target.x;
	const offsetZ = from.z + dz * projection - target.z;
	return offsetX * offsetX + offsetZ * offsetZ <= radius * radius;
}

export function advance(run: Run, now: number, from: Point, to: Point): Run {
	if (run.phase !== "toPickup" && run.phase !== "toDropoff") {
		return run;
	}
	if (timeLeft(run, now) <= 0) {
		return { ...run, phase: "failed", reason: "time_limit", finishedAt: now };
	}
	const route = missionForRoute(run.routeId);
	if (run.phase === "toPickup" && crosses(from, to, route.pickup, route.pickupRadius)) {
		return { ...run, phase: "toDropoff" };
	}
	if (run.phase === "toDropoff" && crosses(from, to, route.dropoff, route.dropoffRadius)) {
		const result = starsFor(timeLeft(run, now), run.damage, run.routeId);
		return { ...run, phase: "complete", ...result, finishedAt: now };
	}
	return run;
}

export function status(run: Run | undefined, now: number): RunStatus {
	const route = missionForRoute(run?.routeId ?? "boardwalk");
	return {
		phase: run?.phase ?? "ready",
		routeId: route.id,
		routeTitle: route.title,
		timeLimit: route.timeLimit,
		timeLeft: run ? timeLeft(run, now) : ParcelHopConfig.timeLimit,
		damage: run?.damage ?? 0,
		stars: run?.stars ?? 0,
		reward: run?.reward ?? 0,
		reason: run?.reason,
	};
}
