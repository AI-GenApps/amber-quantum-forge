import {
	addDamage,
	advance,
	newRun,
	missionForRunNumber,
	ParcelHopConfig,
	sanitizeControl,
	starsFor,
	status,
} from "../src/shared/ParcelHop";

import { describe, expect, test } from "bun:test";
import { MissionRoutes } from "../src/shared/ParcelHop";
import { INPUT_INTERVAL, MAX_RIVALS, MAX_SERVER_SLOTS, RIVAL_INTERVAL, isRateLimited } from "../src/shared/network-policy";
import { selectStreetRivals } from "../src/shared/social";
import { driveDelta, steeringYawDelta } from "../src/shared/driving";
import { defaultVehicleId, isVehicleId, vehicleCatalog, vehicleForId } from "../src/shared/vehicle-catalog";

Object.defineProperty(Array.prototype, "size", { configurable: true, value() { return this.length; } });
globalThis.math = Math;

describe("Parcel Hop rules", () => {
	test("sanitizes client control values", () => {
		expect(sanitizeControl(2)).toBe(1);
		expect(sanitizeControl(-2)).toBe(-1);
		expect(sanitizeControl(Number.NaN)).toBe(0);
		expect(sanitizeControl(Number.POSITIVE_INFINITY)).toBe(1);
		expect(sanitizeControl(Number.NEGATIVE_INFINITY)).toBe(-1);
	});

	test("requires the pickup before the drop-off", () => {
		const run = newRun(100);
		const segment = { from: { x: 0, z: 10 }, to: { x: 0, z: -150 } };
		const pickup = advance(run, 105, segment.from, segment.to);
		expect(pickup.phase).toBe("toDropoff");
		const dropoff = advance(pickup, 106, segment.from, segment.to);
		expect(dropoff.phase).toBe("complete");
	});

	test("rewards stars using time and damage thresholds", () => {
		expect(starsFor(62.5, 1)).toEqual({ stars: 3, reward: 96 });
		expect(starsFor(61, 2)).toEqual({ stars: 2, reward: 64 });
		expect(starsFor(0, 3)).toEqual({ stars: 1, reward: 40 });
		expect(starsFor(20, 4)).toEqual({ stars: 0, reward: 0 });
	});

	test("fails after four collisions and when the clock expires", () => {
		let damaged = newRun(100);
		for (let collision = 0; collision < 4; collision += 1) {
			damaged = addDamage(damaged, 120);
		}
		expect(damaged).toMatchObject({ phase: "failed", reason: "damage_limit", damage: 4 });
		const timedOut = advance(newRun(100), 100 + ParcelHopConfig.timeLimit, { x: 0, z: 130 }, { x: 0, z: 120 });
		expect(timedOut).toMatchObject({ phase: "failed", reason: "time_limit" });
	});

	test("freezes the displayed time after completion and failure", () => {
		const initialRun = newRun(100);
		const atPickup = advance(initialRun, 105, { x: 0, z: 10 }, { x: 0, z: -10 });
		const completed = advance(atPickup, 106, { x: 0, z: -130 }, { x: 0, z: -150 });
		const damageFailed = addDamage(addDamage(addDamage(addDamage(initialRun, 120), 121), 122), 123);
		const timedOut = advance(initialRun, 180, { x: 0, z: 130 }, { x: 0, z: 120 });

		for (const terminalRun of [completed, damageFailed, timedOut]) {
			const finishedTime = status(terminalRun, terminalRun.finishedAt ?? 0).timeLeft;
			expect(status(terminalRun, 500).timeLeft).toBe(finishedTime);
		}
	});

	test("keeps run state independent between players", () => {
		const firstPlayer = addDamage(newRun(0), 1);
		const secondPlayer = newRun(0);
		expect(firstPlayer.damage).toBe(1);
		expect(secondPlayer.damage).toBe(0);
	});

	test("cycles through every route and keeps the sequence endless", () => {
		const routeIds = ["boardwalk", "marina", "pier", "lighthouse", "seaglass", "festival"];
		expect(MissionRoutes.map((route) => route.id)).toEqual(routeIds);
		for (let index = 0; index < routeIds.length; index += 1) {
			expect(newRun(index * 100, index).routeId).toBe(routeIds[index]);
		}
		expect(newRun(600, 6).routeId).toBe(routeIds[0]);
		expect(missionForRunNumber(1).timeLimit).toBe(78);
		expect(missionForRunNumber(2).timeLimit).toBe(74);
		expect(missionForRunNumber(4).timeLimit).toBe(76);
		expect(missionForRunNumber(5).timeLimit).toBe(79);
	});

	test("evaluates the selected route's pickup and delivery gates", () => {
		const routeRun = newRun(100, 1);
		const pickup = advance(routeRun, 102, { x: 20, z: 25 }, { x: 20, z: 0 });
		const delivery = advance(pickup, 106, { x: 20, z: 0 }, { x: -20, z: -160 });
		expect(pickup.phase).toBe("toDropoff");
		expect(delivery.phase).toBe("complete");
	});

	test("keeps the vehicle shop aligned with the server driving catalog", () => {
		expect(vehicleCatalog.map((vehicle) => vehicle.id)).toEqual([
			"coastal-coupe", "sunset-roadster", "marina-gt", "boardwalk-buggy", "pier-classic",
		]);
		expect(defaultVehicleId).toBe("coastal-coupe");
		expect(vehicleForId("marina-gt").topSpeed).toBeGreaterThan(vehicleForId(defaultVehicleId).topSpeed);
		expect(vehicleForId("sunset-roadster").steering).toBeGreaterThan(vehicleForId(defaultVehicleId).steering);
		expect(isVehicleId("pier-classic")).toBe(true);
		expect(isVehicleId("unowned-car")).toBe(false);
	});

	test("caps live same-route rivals and their request and slot rates", () => {
		const routeId = "boardwalk";
		const candidates = Array.from({ length: 9 }, (_, index) => ({
			userId: index + 1,
			name: `Driver ${index + 1}`,
			routeId,
			phase: "toDropoff",
			position: { x: index, z: -index },
			yaw: 0,
			progress: index / 10,
			vehicleId: "coastal-coupe",
		}));
		candidates.push({ ...candidates[0], userId: 99, routeId: "marina", progress: 1 });
		candidates.push({ ...candidates[0], userId: 100, phase: "failed", progress: 1 });
		const rivals = selectStreetRivals(candidates, 1, routeId);
		expect(rivals).toHaveLength(MAX_RIVALS);
		expect(rivals[0].userId).toBe(9);
		expect(rivals.some((rival) => rival.userId === 99 || rival.userId === 100 || rival.userId === 1)).toBe(false);
		expect(MAX_SERVER_SLOTS).toBe(50);
		expect(INPUT_INTERVAL).toBeGreaterThanOrEqual(0.08);
		expect(RIVAL_INTERVAL).toBe(0.25);
		expect(isRateLimited(10, 10.05, INPUT_INTERVAL)).toBe(true);
		expect(isRateLimited(10, 10.1, INPUT_INTERVAL)).toBe(false);
	});

	test("right steering moves toward positive X and left steering toward negative X", () => {
		const rightYaw = steeringYawDelta(0, 1, 2.6, 20, 20, 0.05);
		const leftYaw = steeringYawDelta(0, -1, 2.6, 20, 20, 0.05);
		expect(driveDelta(rightYaw, 20, 0.05).x).toBeGreaterThan(0);
		expect(driveDelta(leftYaw, 20, 0.05).x).toBeLessThan(0);
	});
});
