import { describe, expect, test } from "bun:test";
import { catalog } from "../src/shared/progression-catalog";
import { CAKE_REQUEST_INTERVAL, isRequestAllowed } from "../src/shared/request-limit";
import {
	CAKE_MILESTONE,
	CAKE_WIDTH,
	createState,
	DROP_DELAY,
	dropCake,
	MAX_FUTURE_SKEW,
	MAX_SPEED_RAMP_LAYERS,
	MAX_TAP_LATENCY,
	MAX_VISIBLE_LAYERS,
	MAX_X,
	MIN_X,
	movementSpeed,
	movingX,
	PLATE_WIDTH,
	resolveTapTime,
	retryRound,
	SPEED_PER_LAYER,
	START_SPEED,
	TEAM_MILESTONE,
	withTeam,
} from "../src/shared/rules";
import { CAKE_RIVAL_UPDATE_INTERVAL, MAX_CAKE_RIVALS, selectCakeRivals } from "../src/shared/social";
import { cakeThemes, defaultCakeThemeId, nextOwnedTheme } from "../src/shared/themes";

Object.defineProperty(Array.prototype, "size", { configurable: true, value() { return this.length; } });

function tapAt(state, targetX) {
	const tapTime = state.start + (targetX - MIN_X) / movementSpeed(state);
	const serverNow = tapTime + 0.03;
	return dropCake(state, tapTime, serverNow);
}

function ownedFreeThemes() {
	return Object.fromEntries(cakeThemes.slice(0, 3).map((theme) => [theme.id, true]));
}

function rival(userId, score) {
	return {
		userId,
		displayName: `Baker${userId}`,
		theme: defaultCakeThemeId,
		phase: "playing",
		positions: Array.from({ length: Math.min(score, 14) }, (_, index) => index / 3 - 2),
		score,
		best: score,
		revision: score,
	};
}

describe("Wobblecake! deterministic stacking rules", () => {
	test("moves left to right and back on a server-time triangle wave", () => {
		const state = createState(100);
		const start = state.start;
		const speed = movementSpeed(state);

		expect(movingX(state, start)).toBe(MIN_X);
		expect(movingX(state, start + 8 / speed)).toBeCloseTo(0, 8);
		expect(movingX(state, start + 16 / speed)).toBeCloseTo(MAX_X, 8);
		expect(movingX(state, start + 24 / speed)).toBeCloseTo(0, 8);
		expect(movingX(state, start + 32 / speed)).toBeCloseTo(MIN_X, 8);
		expect(CAKE_WIDTH).toBe(6.08);
		expect(PLATE_WIDTH).toBe(8.6);
	});

	test("ramps movement speed by cumulative score and caps the ramp", () => {
		const first = createState(100);
		const high = { ...first, score: 48, theme: "rose-garden" };

		expect(movementSpeed(first)).toBe(START_SPEED);
		expect(movementSpeed(high)).toBeCloseTo(START_SPEED + MAX_SPEED_RAMP_LAYERS * SPEED_PER_LAYER + 1.15, 8);
		expect(movementSpeed(high)).toBeLessThan(START_SPEED + 10);
	});

	test("bounds client tap timestamps to the latency window", () => {
		expect(resolveTapTime(20 - MAX_TAP_LATENCY, 20)).toBe(20 - MAX_TAP_LATENCY);
		expect(resolveTapTime(20 - MAX_TAP_LATENCY - 0.001, 20)).toBeUndefined();
		expect(resolveTapTime(20 + MAX_FUTURE_SKEW, 20)).toBe(20);
		expect(resolveTapTime(20 + MAX_FUTURE_SKEW + 0.001, 20)).toBeUndefined();
		expect(resolveTapTime(Number.NaN, 20)).toBeUndefined();
		expect(resolveTapTime(20, Number.POSITIVE_INFINITY)).toBeUndefined();
	});

	test("keeps opening placements forgiving and stores successful centers", () => {
		const initial = createState(100);
		const firstTapTime = initial.start + (4 - MIN_X) / movementSpeed(initial);
		const firstServerNow = firstTapTime + 0.03;
		const first = dropCake(initial, firstTapTime, firstServerNow);
		expect(first).toMatchObject({ accepted: true, landed: true, reason: "placed" });
		expect(first.state).toMatchObject({ score: 1, phase: "playing", verdict: "close", revision: 1 });
		expect(first.state.positions).toHaveLength(1);
		expect(first.state.start).toBeCloseTo(firstServerNow + DROP_DELAY, 8);

		const second = tapAt(first.state, first.state.lastX);
		expect(second).toMatchObject({ accepted: true, landed: true, reason: "placed" });
		expect(second.state).toMatchObject({ score: 2, phase: "playing", verdict: "good", revision: 2 });
		expect(second.state.positions).toHaveLength(2);
	});

	test("continues beyond eight layers, crowns every eight, and retains only twelve positions", () => {
		let state = createState(100);
		const milestones = [];

		for (let layer = 1; layer <= 24; layer += 1) {
			const result = tapAt(state, 0);
			expect(result).toMatchObject({ accepted: true, landed: true, reason: "placed" });
			state = result.state;
			if (state.verdict === "crowned") milestones.push(state.score);
		}

		expect(milestones).toEqual([CAKE_MILESTONE, CAKE_MILESTONE * 2, CAKE_MILESTONE * 3]);
		expect(state).toMatchObject({ score: 24, best: 24, phase: "playing", cakesCompleted: 3, team: 24 });
		expect(state.positions).toHaveLength(MAX_VISIBLE_LAYERS);
		expect(state.positions.every((position) => Math.abs(position) < 1e-9)).toBe(true);
	});

	test("grades balanced saves and topples a stack that exceeds its balance", () => {
		const leaning = { ...createState(100), start: 100, positions: [4, 4], score: 2, lastX: 4, balanceCenter: 4 };
		const saved = tapAt(leaning, 0);
		expect(saved).toMatchObject({ accepted: true, landed: true });
		expect(saved.state.score).toBe(3);
		expect(saved.state.lastX).toBeCloseTo(0, 8);

		const toppled = tapAt(leaning, 4);
		expect(toppled).toMatchObject({ accepted: true, landed: false, reason: "miss" });
		expect(toppled.state).toMatchObject({ phase: "lost", verdict: "miss", score: 2, revision: 1 });
		expect(toppled.state.positions).toEqual([4, 4]);
		expect(toppled.state.lastX).toBeCloseTo(4, 8);
	});

	test("preserves the best after a miss and respects owned and equipped themes", () => {
		const first = tapAt(createState(100), 0);
		const miss = tapAt(first.state, 7);
		expect(miss).toMatchObject({ accepted: true, landed: false, reason: "miss" });
		expect(miss.state).toMatchObject({ phase: "lost", score: 1, best: 1, team: 1 });

		const owned = ownedFreeThemes();
		const secondRound = retryRound(miss.state, 500, owned);
		expect(secondRound).toMatchObject({ round: 2, theme: "choco-cafe", score: 0, best: 1, phase: "playing", revision: 3 });
		if (!secondRound) return;

		const equipped = retryRound({ ...secondRound, phase: "lost" }, 600, owned, "blueberry-lagoon");
		expect(equipped).toMatchObject({ round: 3, theme: "blueberry-lagoon", revision: 4 });
		const locked = retryRound({ ...secondRound, phase: "lost" }, 700, owned, "rose-garden");
		expect(locked?.theme).toBe("blueberry-lagoon");
		expect(nextOwnedTheme(defaultCakeThemeId, owned)).toBe("choco-cafe");
	});

	test("keeps every theme in the game-specific progression catalog", () => {
		expect(cakeThemes).toHaveLength(8);
		expect(new Set(cakeThemes.map((theme) => theme.id)).size).toBe(cakeThemes.length);
		expect(catalog).toHaveLength(cakeThemes.length);
		expect(catalog.every((item) => item.category === "theme")).toBe(true);
		expect(catalog.filter((item) => item.defaultOwned)).toHaveLength(3);
		expect(catalog.slice(3).every((item) => item.price > 0)).toBe(true);
	});

	test("caps same-server rival snapshots and their visible position windows", () => {
		const candidates = Array.from({ length: 9 }, (_, index) => rival(index + 2, index + 1));
		candidates.push(rival(1, 200));
		const selected = selectCakeRivals(candidates, 1, 99);

		expect(selected).toHaveLength(MAX_CAKE_RIVALS);
		expect(selected.map((candidate) => candidate.userId)).toEqual([10, 9, 8, 7, 6]);
		expect(selected.every((candidate) => candidate.positions.length <= MAX_VISIBLE_LAYERS)).toBe(true);
		expect(selected.every((candidate) => candidate.displayName.length <= 18)).toBe(true);
		expect(CAKE_RIVAL_UPDATE_INTERVAL).toBeGreaterThan(0);
	});

	test("rate limits remote requests", () => {
		expect(isRequestAllowed(undefined, 10, CAKE_REQUEST_INTERVAL)).toBe(true);
		expect(isRequestAllowed(10, 10.099, CAKE_REQUEST_INTERVAL)).toBe(false);
		expect(isRequestAllowed(10, 10.11, CAKE_REQUEST_INTERVAL)).toBe(true);
		expect(isRequestAllowed(11, 10, CAKE_REQUEST_INTERVAL)).toBe(false);
		expect(isRequestAllowed(10, Number.NaN, CAKE_REQUEST_INTERVAL)).toBe(false);
		expect(isRequestAllowed(10, 11, -1)).toBe(false);
	});

	test("tracks shared server milestones without changing a player's revision", () => {
		const milestone = tapAt(createState(100, 0, TEAM_MILESTONE - 1), 0);
		expect(milestone).toMatchObject({ accepted: true, landed: true, teamMilestone: true });
		expect(milestone.state.team).toBe(TEAM_MILESTONE);
		expect(withTeam(milestone.state, 40)).toMatchObject({ team: 40, revision: milestone.state.revision });
	});

	test("rejects early and stale drops without mutating state", () => {
		const state = createState(100);
		const early = dropCake(state, state.start - 0.01, state.start + 0.01);
		expect(early).toMatchObject({ accepted: false, reason: "too-early" });
		expect(early.state).toBe(state);

		const stale = dropCake(state, state.start, state.start + MAX_TAP_LATENCY + 0.01);
		expect(stale).toMatchObject({ accepted: false, reason: "invalid-time" });
		expect(stale.state).toBe(state);
	});
});
