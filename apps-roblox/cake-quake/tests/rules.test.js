import { describe, expect, test } from "bun:test";
import {
    CAKE_WIDTH,
    createState,
    DROP_DELAY,
    dropCake,
    GOAL,
    MAX_FUTURE_SKEW,
    MAX_TAP_LATENCY,
    MAX_X,
    MIN_X,
    movementSpeed,
    movingX,
    PLATE_WIDTH,
    resolveTapTime,
    retryRound,
    SPEED_PER_LAYER,
    SPEED_PER_THEME,
    START_SPEED,
    TEAM_MILESTONE,
    withTeam,
} from "../src/shared/rules";

function tapAt(state, targetX) {
    const tapTime = state.start + (targetX - MIN_X) / movementSpeed(state);
    const serverNow = tapTime + 0.03;
    return dropCake(state, tapTime, serverNow);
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

    test("raises movement speed by layer and rotating theme", () => {
        const first = createState(100);
        const high = { ...first, positions: [0, 0, 0, 0, 0, 0, 0], theme: 2 };

        expect(movementSpeed(first)).toBe(START_SPEED);
        expect(movementSpeed(high)).toBe(START_SPEED + 7 * SPEED_PER_LAYER + 2 * SPEED_PER_THEME);
        expect(movementSpeed(high)).toBe(10.1);
    });

    test("bounds client tap timestamps to the latency window and clamps future skew", () => {
        expect(resolveTapTime(20 - MAX_TAP_LATENCY, 20)).toBe(20 - MAX_TAP_LATENCY);
        expect(resolveTapTime(20 - MAX_TAP_LATENCY - 0.001, 20)).toBeUndefined();
        expect(resolveTapTime(20 + MAX_FUTURE_SKEW, 20)).toBe(20);
        expect(resolveTapTime(20 + MAX_FUTURE_SKEW + 0.001, 20)).toBeUndefined();
        expect(resolveTapTime(Number.NaN, 20)).toBeUndefined();
        expect(resolveTapTime(20, Number.POSITIVE_INFINITY)).toBeUndefined();
    });

    test("keeps the first two placements forgiving while storing only successful centers", () => {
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

    test("grades a centered placement as perfect and tracks a 12-layer server milestone", () => {
        const centered = tapAt(createState(100), 0);
        expect(centered.state.verdict).toBe("perfect");
        expect(centered.state.team).toBe(1);

        const milestone = tapAt(createState(100, 0, TEAM_MILESTONE - 1), 0);
        expect(milestone).toMatchObject({ accepted: true, landed: true, teamMilestone: true });
        expect(milestone.state.team).toBe(TEAM_MILESTONE);
        expect(withTeam(milestone.state, 40)).toMatchObject({ team: 40, revision: milestone.state.revision });
    });

    test("allows a balanced recenter and topples an overlapping but unbalanced stack", () => {
        const leaning = { ...createState(100), start: 100, positions: [4, 4], score: 2, lastX: 4 };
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

    test("wins at exactly eight successful layers", () => {
        let state = createState(100);

        for (let layer = 0; layer < GOAL; layer += 1) {
            const result = tapAt(state, 0);
            expect(result).toMatchObject({ accepted: true, landed: true, reason: "placed" });
            state = result.state;
        }

        expect(state).toMatchObject({ score: GOAL, best: GOAL, phase: "won", verdict: "won", revision: GOAL, team: GOAL });
        expect(state.positions).toHaveLength(GOAL);
    });

    test("preserves the best stack after a miss and rotates three themes on retry", () => {
        const first = tapAt(createState(100), 0);
        const miss = tapAt(first.state, 7);
        expect(miss).toMatchObject({ accepted: true, landed: false, reason: "miss" });
        expect(miss.state).toMatchObject({ phase: "lost", score: 1, best: 1, team: 1 });
        expect(miss.state.positions).toHaveLength(1);

        const secondRound = retryRound(miss.state, 500);
        expect(secondRound).toMatchObject({
            round: 2,
            theme: 1,
            start: 500 + DROP_DELAY,
            positions: [],
            score: 0,
            best: 1,
            phase: "playing",
            verdict: "ready",
            team: 1,
            revision: 3,
        });
        if (!secondRound) return;

        const thirdRound = retryRound({ ...secondRound, phase: "won" }, 600);
        expect(thirdRound).toMatchObject({ round: 3, theme: 2, revision: 4 });
        if (!thirdRound) return;

        const fourthRound = retryRound({ ...thirdRound, phase: "lost" }, 700);
        expect(fourthRound).toMatchObject({ round: 4, theme: 0, revision: 5 });
    });

    test("does not mutate state for early or out-of-window drops", () => {
        const state = createState(100);
        const early = dropCake(state, state.start - 0.01, state.start + 0.01);
        expect(early).toMatchObject({ accepted: false, reason: "too-early" });
        expect(early.state).toBe(state);

        const stale = dropCake(state, state.start, state.start + MAX_TAP_LATENCY + 0.01);
        expect(stale).toMatchObject({ accepted: false, reason: "invalid-time" });
        expect(stale.state).toBe(state);
    });
});
