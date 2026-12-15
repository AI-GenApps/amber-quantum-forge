export type Point = { x: number; z: number };

export type RunPhase = "ready" | "toPickup" | "toDropoff" | "complete" | "failed";

export type Run = {
	phase: RunPhase;
	startedAt: number;
	damage: number;
	stars: number;
	reward: number;
	finishedAt?: number;
	reason?: "time_limit" | "damage_limit";
};

export type RunStatus = {
	phase: RunPhase;
	timeLeft: number;
	damage: number;
	stars: number;
	reward: number;
	reason?: "time_limit" | "damage_limit";
};

export const ParcelHopConfig = {
	timeLimit: 80,
	maxDamage: 3,
	start: { x: 0, z: 130 },
	pickup: { x: 0, z: 0 },
	dropoff: { x: 0, z: -140 },
	pickupRadius: 14,
	dropoffRadius: 16,
	starTargets: [
		{ stars: 3, minTimeLeft: 62.5, maxDamage: 1, reward: 96 },
		{ stars: 2, minTimeLeft: 59, maxDamage: 2, reward: 64 },
		{ stars: 1, minTimeLeft: 0, maxDamage: 3, reward: 40 },
	],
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

export function newRun(now: number): Run {
	return { phase: "toPickup", startedAt: now, damage: 0, stars: 0, reward: 0 };
}

export function timeLeft(run: Run, now: number): number {
	const effectiveNow = run.finishedAt ?? now;
	return max(0, ParcelHopConfig.timeLimit - max(0, effectiveNow - run.startedAt));
}

export function starsFor(remaining: number, damage: number): { stars: number; reward: number } {
	for (const target of ParcelHopConfig.starTargets) {
		if (remaining >= target.minTimeLeft && damage <= target.maxDamage) {
			return { stars: target.stars, reward: target.reward };
		}
	}
	return { stars: 0, reward: 0 };
}

export function addDamage(run: Run, now: number): Run {
	if (run.phase !== "toPickup" && run.phase !== "toDropoff") {
		return run;
	}
	const damage = run.damage + 1;
	return damage > ParcelHopConfig.maxDamage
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
	if (run.phase === "toPickup" && crosses(from, to, ParcelHopConfig.pickup, ParcelHopConfig.pickupRadius)) {
		return { ...run, phase: "toDropoff" };
	}
	if (run.phase === "toDropoff" && crosses(from, to, ParcelHopConfig.dropoff, ParcelHopConfig.dropoffRadius)) {
		const result = starsFor(timeLeft(run, now), run.damage);
		return { ...run, phase: "complete", ...result, finishedAt: now };
	}
	return run;
}

export function status(run: Run | undefined, now: number): RunStatus {
	return {
		phase: run?.phase ?? "ready",
		timeLeft: run ? timeLeft(run, now) : ParcelHopConfig.timeLimit,
		damage: run?.damage ?? 0,
		stars: run?.stars ?? 0,
		reward: run?.reward ?? 0,
		reason: run?.reason,
	};
}
