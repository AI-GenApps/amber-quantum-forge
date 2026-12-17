const PLAYER_WINDOW_SECONDS = 10;
const PLAYER_WINDOW_LIMIT = 14;
const SERVER_WINDOW_SECONDS = 10;
const SERVER_WINDOW_LIMIT = 220;

export type RateLimitState = {
    players: Map<number, number[]>;
    server: number[];
};

export function createRateLimitState(): RateLimitState {
    return { players: new Map(), server: [] };
}

function allowWindow(events: number[], now: number, windowSeconds: number, limit: number): boolean {
    if (!typeIs(now, "number") || now - now !== 0 || now < 0) return false;
    while (events.size() > 0 && now - (events[0] ?? now) >= windowSeconds) events.shift();
    if (events.size() >= limit) return false;
    events.push(now);
    return true;
}

export function allowGameRequest(state: RateLimitState, userId: number, now: number): boolean {
    const personal = state.players.get(userId) ?? [];
    const personalAllowed = allowWindow(personal, now, PLAYER_WINDOW_SECONDS, PLAYER_WINDOW_LIMIT);
    state.players.set(userId, personal);
    if (!personalAllowed) return false;
    return allowWindow(state.server, now, SERVER_WINDOW_SECONDS, SERVER_WINDOW_LIMIT);
}

export function forgetRateLimitPlayer(state: RateLimitState, userId: number): void {
    state.players.delete(userId);
}
