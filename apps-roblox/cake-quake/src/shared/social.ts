import { MAX_VISIBLE_LAYERS } from "./rules";
import type { CakeThemeId } from "./themes";
import type { Phase } from "./rules";

export const MAX_CAKE_RIVALS = 5;
export const CAKE_RIVAL_UPDATE_INTERVAL = 0.8;

export type CakeRivalCandidate = {
	userId: number;
	displayName: string;
	theme: CakeThemeId;
	phase: Phase;
	positions: number[];
	score: number;
	best: number;
	revision: number;
};

export type CakeRivalSnapshot = CakeRivalCandidate;

function boundedLimit(value: number): number {
	if (value - value !== 0 || value <= 0) return 0;
	const bounded = value > MAX_CAKE_RIVALS ? MAX_CAKE_RIVALS : value;
	return bounded - (bounded % 1);
}

export function selectCakeRivals(
	candidates: readonly CakeRivalCandidate[],
	viewerUserId: number,
	limit = MAX_CAKE_RIVALS,
): CakeRivalSnapshot[] {
	const targetCount = boundedLimit(limit);
	let selected: CakeRivalCandidate[] = [];
	for (const candidate of candidates) {
		if (candidate.userId === viewerUserId || candidate.score <= 0) continue;
		const ordered: CakeRivalCandidate[] = [];
		let inserted = false;
		for (const current of selected) {
			const ahead = candidate.score > current.score
				|| (candidate.score === current.score && candidate.best > current.best)
				|| (candidate.score === current.score && candidate.best === current.best && candidate.userId < current.userId);
			if (!inserted && ahead) {
				ordered.push(candidate);
				inserted = true;
			}
			ordered.push(current);
		}
		if (!inserted) ordered.push(candidate);
		if (ordered.size() > targetCount) ordered.pop();
		selected = ordered;
	}

	const snapshots: CakeRivalSnapshot[] = [];
	for (const candidate of selected) {
		const positions: number[] = [];
		const firstPosition = candidate.positions.size() > MAX_VISIBLE_LAYERS
			? candidate.positions.size() - MAX_VISIBLE_LAYERS
			: 0;
		for (let index = firstPosition; index < candidate.positions.size(); index += 1) {
			const position = candidate.positions[index];
			if (position !== undefined) positions.push(position);
		}
		snapshots.push({ ...candidate, positions });
	}
	return snapshots;
}
