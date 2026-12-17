type RateLimitState = {
    players: Map<number, number[]>;
    global: number[];
};

const PLAYER_LIMIT = 16;
const GLOBAL_LIMIT = 240;
const WINDOW_SECONDS = 10;

export function createRateLimitState(): RateLimitState {
    return { players: new Map(), global: [] };
}

function pruneTimes(values: number[], now: number): number[] {
    const kept: number[] = [];
    for (const timestamp of values) {
        if (now - timestamp < WINDOW_SECONDS && now >= timestamp) kept.push(timestamp);
    }
    return kept;
}

export function allowGameRequest(state: RateLimitState, userId: number, now: number): boolean {
    const playerTimes = pruneTimes(state.players.get(userId) ?? [], now);
    const globalTimes = pruneTimes(state.global, now);
    if (playerTimes.size() >= PLAYER_LIMIT || globalTimes.size() >= GLOBAL_LIMIT) {
        state.players.set(userId, playerTimes);
        state.global = globalTimes;
        return false;
    }
    playerTimes.push(now);
    globalTimes.push(now);
    state.players.set(userId, playerTimes);
    state.global = globalTimes;
    return true;
}

export function forgetRateLimitPlayer(state: RateLimitState, userId: number): void {
    state.players.delete(userId);
}
