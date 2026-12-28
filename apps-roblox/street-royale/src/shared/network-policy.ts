export const STATUS_INTERVAL = 0.25;
export const INPUT_INTERVAL = 0.08;
export const READY_INTERVAL = 2;
export const START_INTERVAL = 0.75;
export const RIVAL_INTERVAL = 0.25;
export const MAX_RIVALS = 4;
export const MAX_SERVER_SLOTS = 50;

export function isRateLimited(lastAcceptedAt: number, now: number, interval: number): boolean {
	return now - lastAcceptedAt < interval;
}
