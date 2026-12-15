export type Phase = "playing" | "won" | "lost";
export type Verdict = "ready" | "good" | "perfect" | "close" | "miss" | "won";
export type PlacementVerdict = "good" | "perfect" | "close";

export type State = {
    round: number;
    theme: number;
    start: number;
    positions: number[];
    best: number;
    score: number;
    phase: Phase;
    lastX: number;
    verdict: Verdict;
    team: number;
    revision: number;
};

export type DropResult = {
    state: State;
    accepted: boolean;
    landed: boolean;
    reason: "placed" | "miss" | "too-early" | "invalid-time" | "round-ended";
    teamMilestone: boolean;
};

export const GOAL = 8;
export const THEME_COUNT = 3;
export const TEAM_MILESTONE = 12;
export const MIN_X = -8;
export const MAX_X = 8;
export const CAKE_WIDTH = 6.08;
export const PLATE_WIDTH = 8.6;
export const START_SPEED = 5.5;
export const SPEED_PER_LAYER = 0.6;
export const SPEED_PER_THEME = 0.2;
export const DROP_DELAY = 0.65;
export const MAX_TAP_LATENCY = 0.25;
export const MAX_FUTURE_SKEW = 0.05;

function isFiniteNumber(value: number): boolean {
    return value - value === 0;
}

function minimum(left: number, right: number): number {
    return left < right ? left : right;
}

function maximum(left: number, right: number): number {
    return left > right ? left : right;
}

function absolute(value: number): number {
    return value < 0 ? -value : value;
}

function arrayCount(values: readonly number[]): number {
    let count = 0;
    for (const _value of values) count += 1;
    return count;
}

function clamp(value: number, lower: number, upper: number): number {
    return minimum(maximum(value, lower), upper);
}

export function createState(now: number, best = 0, team = 0): State {
    return {
        round: 1,
        theme: 0,
        start: now + DROP_DELAY,
        positions: [],
        best,
        score: 0,
        phase: "playing",
        lastX: 0,
        verdict: "ready",
        team,
        revision: 0,
    };
}

export function movementSpeed(state: State): number {
    const ramp = minimum(arrayCount(state.positions), GOAL - 1);
    return START_SPEED + ramp * SPEED_PER_LAYER + state.theme * SPEED_PER_THEME;
}

export function movingX(state: State, now: number): number {
    if (!isFiniteNumber(now) || now <= state.start) return MIN_X;

    const span = MAX_X - MIN_X;
    const travel = (now - state.start) * movementSpeed(state);
    const phase = travel % (span * 2);
    if (phase <= span) return MIN_X + phase;
    return MAX_X - (phase - span);
}

export function resolveTapTime(clientTime: number, serverNow: number): number | undefined {
    if (!isFiniteNumber(clientTime) || !isFiniteNumber(serverNow) || serverNow < 0) return undefined;

    const age = serverNow - clientTime;
    if (age > MAX_TAP_LATENCY + 0.000001 || age < -MAX_FUTURE_SKEW - 0.000001) return undefined;
    return minimum(clientTime, serverNow);
}

function requiredOverlapRatio(layerIndex: number): number {
    if (layerIndex === 0) return 0.32;
    if (layerIndex === 1) return 0.13;
    return 0.19 + minimum(layerIndex - 2, 6) * 0.025;
}

function balanceLimit(layerIndex: number): number {
    if (layerIndex <= 1) return PLATE_WIDTH / 2 + 0.65;
    return maximum(2.9, 3.8 - (layerIndex - 2) * 0.15);
}

function overlapLength(leftWidth: number, rightWidth: number, centerGap: number): number {
    const halfWidths = (leftWidth + rightWidth) / 2;
    return clamp(halfWidths - centerGap, 0, minimum(leftWidth, rightWidth));
}

function centerOfMass(positions: readonly number[], nextX: number): number {
    let total = nextX;
    let count = 1;
    for (const position of positions) {
        total += position;
        count += 1;
    }
    return total / count;
}

function placementVerdict(
    layerIndex: number,
    x: number,
    targetX: number,
    overlap: number,
    center: number,
    requiredRatio: number,
    limit: number,
): PlacementVerdict {
    const overlapRatio = overlap / CAKE_WIDTH;
    const balance = absolute(center);
    const targetOffset = absolute(x - targetX);
    if (overlapRatio >= 0.9 && targetOffset <= 0.6 && balance <= 0.9) return "perfect";

    const closeToEdge = overlapRatio < requiredRatio + 0.14;
    const closeToTopple = limit - balance < 0.5;
    if (closeToEdge || closeToTopple || (layerIndex === 0 && balance > PLATE_WIDTH / 2 - 0.6)) return "close";
    return "good";
}

function unchanged(state: State, reason: DropResult["reason"]): DropResult {
    return { state, accepted: false, landed: false, reason, teamMilestone: false };
}

export function dropCake(state: State, clientTime: number, serverNow: number): DropResult {
    if (state.phase !== "playing") return unchanged(state, "round-ended");

    const tapTime = resolveTapTime(clientTime, serverNow);
    if (tapTime === undefined) return unchanged(state, "invalid-time");
    if (serverNow < state.start || tapTime < state.start) return unchanged(state, "too-early");

    const x = movingX(state, tapTime);
    const layerIndex = arrayCount(state.positions);
    const targetX = layerIndex === 0 ? 0 : state.positions[layerIndex - 1] ?? 0;
    const overlap =
        layerIndex === 0
            ? overlapLength(CAKE_WIDTH, PLATE_WIDTH, absolute(x))
            : overlapLength(CAKE_WIDTH, CAKE_WIDTH, absolute(x - targetX));
    const requiredRatio = requiredOverlapRatio(layerIndex);
    const requiredOverlap = CAKE_WIDTH * requiredRatio;
    const center = centerOfMass(state.positions, x);
    const limit = balanceLimit(layerIndex);

    if (overlap < requiredOverlap || absolute(center) > limit || layerIndex >= GOAL) {
        const missed: State = {
            ...state,
            phase: "lost",
            lastX: x,
            verdict: "miss",
            revision: state.revision + 1,
        };
        return { state: missed, accepted: true, landed: false, reason: "miss", teamMilestone: false };
    }

    const positions = [...state.positions, x];
    const score = arrayCount(positions);
    const won = score >= GOAL;
    const team = state.team + 1;
    const placed: State = {
        ...state,
        start: serverNow + DROP_DELAY,
        positions,
        best: maximum(state.best, score),
        score,
        phase: won ? "won" : "playing",
        lastX: x,
        verdict: won ? "won" : placementVerdict(layerIndex, x, targetX, overlap, center, requiredRatio, limit),
        team,
        revision: state.revision + 1,
    };

    return {
        state: placed,
        accepted: true,
        landed: true,
        reason: "placed",
        teamMilestone: team % TEAM_MILESTONE === 0,
    };
}

export function retryRound(state: State, serverNow: number): State | undefined {
    if ((state.phase !== "lost" && state.phase !== "won") || !isFiniteNumber(serverNow) || serverNow < 0) return undefined;

    const round = state.round + 1;
    return {
        ...state,
        round,
        theme: (round - 1) % THEME_COUNT,
        start: serverNow + DROP_DELAY,
        positions: [],
        score: 0,
        phase: "playing",
        lastX: 0,
        verdict: "ready",
        revision: state.revision + 1,
    };
}

export function withTeam(state: State, team: number): State {
    return { ...state, team };
}