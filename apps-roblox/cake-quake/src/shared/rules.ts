import { defaultCakeThemeId, isCakeThemeId, nextOwnedTheme, themeById, type CakeThemeId } from "./themes";

export type Phase = "playing" | "lost";
export type Verdict = "ready" | "good" | "perfect" | "close" | "miss" | "crowned";
export type PlacementVerdict = "good" | "perfect" | "close";

export type State = {
    round: number;
    theme: CakeThemeId;
    start: number;
    positions: number[];
    best: number;
    score: number;
    phase: Phase;
    lastX: number;
    balanceCenter: number;
    verdict: Verdict;
    team: number;
    revision: number;
    cakesCompleted: number;
};

export type DropResult = {
    state: State;
    accepted: boolean;
    landed: boolean;
    reason: "placed" | "miss" | "too-early" | "invalid-time" | "round-ended";
    teamMilestone: boolean;
};

export const CAKE_MILESTONE = 8;
export const MAX_VISIBLE_LAYERS = 12;
export const MAX_SPEED_RAMP_LAYERS = 12;
export const TEAM_MILESTONE = 12;
export const MIN_X = -8;
export const MAX_X = 8;
export const CAKE_WIDTH = 6.08;
export const PLATE_WIDTH = 8.6;
export const START_SPEED = 5.5;
export const SPEED_PER_LAYER = 0.6;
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

function clamp(value: number, lower: number, upper: number): number {
    return minimum(maximum(value, lower), upper);
}

export function createState(
    now: number,
    best = 0,
    team = 0,
    theme: CakeThemeId = defaultCakeThemeId,
    cakesCompleted = 0,
): State {
    return {
        round: 1,
        theme,
        start: now + DROP_DELAY,
        positions: [],
        best,
        score: 0,
        phase: "playing",
        lastX: 0,
        balanceCenter: 0,
        verdict: "ready",
        team,
        revision: 0,
        cakesCompleted,
    };
}

export function movementSpeed(state: State): number {
    const ramp = minimum(state.score, MAX_SPEED_RAMP_LAYERS);
    return START_SPEED + ramp * SPEED_PER_LAYER + themeById(state.theme).speedBonus;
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
    const layerIndex = state.score;
    const targetX = layerIndex === 0 ? 0 : state.lastX;
    const overlap =
        layerIndex === 0
            ? overlapLength(CAKE_WIDTH, PLATE_WIDTH, absolute(x))
            : overlapLength(CAKE_WIDTH, CAKE_WIDTH, absolute(x - targetX));
    const requiredRatio = requiredOverlapRatio(layerIndex);
    const requiredOverlap = CAKE_WIDTH * requiredRatio;
    const center = (state.balanceCenter * state.score + x) / (state.score + 1);
    const limit = balanceLimit(layerIndex);

    if (overlap < requiredOverlap || absolute(center) > limit) {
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
    if (positions.size() > MAX_VISIBLE_LAYERS) positions.shift();
    const score = state.score + 1;
    const completedCake = score % CAKE_MILESTONE === 0;
    const team = state.team + 1;
    const placed: State = {
        ...state,
        start: serverNow + DROP_DELAY,
        positions,
        best: maximum(state.best, score),
        score,
        cakesCompleted: state.cakesCompleted + (completedCake ? 1 : 0),
        phase: "playing",
        lastX: x,
        balanceCenter: center,
        verdict: completedCake ? "crowned" : placementVerdict(layerIndex, x, targetX, overlap, center, requiredRatio, limit),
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

export function retryRound(
    state: State,
    serverNow: number,
    owned: Record<string, true> = {},
    preferredTheme?: string,
): State | undefined {
    if (state.phase !== "lost" || !isFiniteNumber(serverNow) || serverNow < 0) return undefined;

    const round = state.round + 1;
    const theme = isCakeThemeId(preferredTheme) && (preferredTheme === defaultCakeThemeId || owned[preferredTheme] === true)
        ? preferredTheme
        : nextOwnedTheme(state.theme, owned);
    return {
        ...state,
        round,
        theme,
        start: serverNow + DROP_DELAY,
        positions: [],
        score: 0,
        phase: "playing",
        lastX: 0,
        balanceCenter: 0,
        verdict: "ready",
        revision: state.revision + 1,
    };
}

export function withTeam(state: State, team: number): State {
    return { ...state, team };
}
