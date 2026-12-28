export const CAKE_REQUEST_INTERVAL = 0.1;

export function isRequestAllowed(previousAt: number | undefined, now: number, minimumInterval: number): boolean {
	if (now - now !== 0 || minimumInterval - minimumInterval !== 0 || minimumInterval < 0) return false;
	if (previousAt === undefined) return true;
	if (previousAt - previousAt !== 0 || now < previousAt) return false;
	return now - previousAt >= minimumInterval;
}
