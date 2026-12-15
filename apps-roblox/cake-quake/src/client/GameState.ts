export type GameState = {
	round: number;
	theme: number;
	start: number;
	positions: number[];
	best: number;
	score: number;
	phase: "playing" | "won" | "lost";
	lastX: number;
	verdict: "ready" | "good" | "perfect" | "close" | "miss" | "won";
	team: number;
	revision: number;
};

const phases = new Set(["playing", "won", "lost"]);
const verdicts = new Set(["ready", "good", "perfect", "close", "miss", "won"]);

function finite(value: unknown): value is number {
	return typeIs(value, "number") && value > -math.huge && value < math.huge;
}

function isNumberArray(value: unknown): value is number[] {
	if (!typeIs(value, "table")) return false;
	const positions = value as number[];
	for (let index = 0; index < positions.size(); index += 1) {
		if (!finite(positions[index])) return false;
	}
	return true;
}

export function isGameState(value: unknown): value is GameState {
	if (!typeIs(value, "table")) return false;
	const state = value as Record<string, unknown>;
	if (!finite(state.round) || !finite(state.theme) || !finite(state.start)) return false;
	if (!isNumberArray(state.positions)) return false;
	if (!finite(state.best) || !finite(state.score) || !finite(state.lastX)) return false;
	if (!finite(state.team) || !finite(state.revision)) return false;
	return typeIs(state.phase, "string") && phases.has(state.phase)
		&& typeIs(state.verdict, "string") && verdicts.has(state.verdict);
}
