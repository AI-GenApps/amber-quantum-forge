import { MAX_VISIBLE_LAYERS } from "../shared/rules";
import { isCakeThemeId, type CakeThemeId } from "../shared/themes";

export type GameState = {
	round: number;
	theme: CakeThemeId;
	start: number;
	positions: number[];
	best: number;
	score: number;
	phase: "playing" | "lost";
	lastX: number;
	balanceCenter: number;
	verdict: "ready" | "good" | "perfect" | "close" | "miss" | "crowned";
	team: number;
	revision: number;
	cakesCompleted: number;
	progressionReady: boolean;
};

const phases = new Set(["playing", "lost"]);
const verdicts = new Set(["ready", "good", "perfect", "close", "miss", "crowned"]);

function finite(value: unknown): value is number {
	return typeIs(value, "number") && value > -math.huge && value < math.huge;
}

function isNumberArray(value: unknown): value is number[] {
	if (!typeIs(value, "table")) return false;
	const positions = value as number[];
	if (positions.size() > MAX_VISIBLE_LAYERS) return false;
	for (let index = 0; index < positions.size(); index += 1) {
		if (!finite(positions[index])) return false;
	}
	return true;
}

export function isGameState(value: unknown): value is GameState {
	if (!typeIs(value, "table")) return false;
	const state = value as Record<string, unknown>;
	if (!finite(state.round) || !isCakeThemeId(state.theme) || !finite(state.start)) return false;
	if (!isNumberArray(state.positions)) return false;
	if (!finite(state.best) || !finite(state.score) || !finite(state.lastX) || !finite(state.balanceCenter)) return false;
	if (!finite(state.team) || !finite(state.revision) || !finite(state.cakesCompleted)) return false;
	if (!typeIs(state.progressionReady, "boolean")) return false;
	if (state.positions.size() > state.score || state.best < state.score) return false;
	return typeIs(state.phase, "string") && phases.has(state.phase)
		&& typeIs(state.verdict, "string") && verdicts.has(state.verdict);
}
