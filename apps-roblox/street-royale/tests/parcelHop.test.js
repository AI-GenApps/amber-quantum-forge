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

	test("cycles replay routes with distinct lanes and timers", () => {
		const first = newRun(100, 0);
		const second = newRun(200, 1);
		const third = newRun(300, 2);
		const fourth = newRun(400, 3);
		expect(first.routeId).toBe("boardwalk");
		expect(second.routeId).toBe("marina");
		expect(third.routeId).toBe("pier");
		expect(fourth.routeId).toBe(first.routeId);
		expect(missionForRunNumber(1).timeLimit).toBe(78);
		expect(missionForRunNumber(2).timeLimit).toBe(74);
	});

	test("evaluates the selected route's pickup and delivery gates", () => {
		const routeRun = newRun(100, 1);
		const pickup = advance(routeRun, 102, { x: 20, z: 25 }, { x: 20, z: 0 });
		const delivery = advance(pickup, 106, { x: 20, z: 0 }, { x: -20, z: -160 });
		expect(pickup.phase).toBe("toDropoff");
		expect(delivery.phase).toBe("complete");
	});
});
