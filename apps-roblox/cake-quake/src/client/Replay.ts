import { movingX } from "../shared/rules";
import { createCake, createCrown } from "./art";
import type { GameState } from "./GameState";

const LAYER_HEIGHT = 1.75;
const CENTER_HEIGHT = 0.875;

export type ReplayHandle = {
	stop: () => void;
};

function place(model: Model, x: number, index: number): void {
	model.PivotTo(new CFrame(x, CENTER_HEIGHT + LAYER_HEIGHT * index, 0));
}

function frameModel(model: Model, x: number, y: number, z: number, roll: number): void {
	model.PivotTo(new CFrame(x, y, z).mul(CFrame.Angles(0, 0, roll)));
}

export function playReplay(
	parent: Folder,
	state: GameState,
	getServerTime: () => number,
	onFinished: () => void,
): ReplayHandle {
	const folder = new Instance("Folder");
	folder.Name = "SlowMotionReplay";
	folder.Parent = parent;
	let running = true;
	let completed = false;
	const finish = (): void => {
		if (completed) return;
		completed = true;
		running = false;
		if (folder.Parent) folder.Destroy();
		onFinished();
	};
	const successful: number[] = [];
	for (const x of state.positions) successful.push(x);
	const startIndex = math.max(0, successful.size() - 3);
	const replayPositions: number[] = [];
	const replayModels: Model[] = [];
	const replayState: GameState = { ...state, positions: replayPositions, phase: "playing", start: getServerTime() };
	for (let index = 0; index < startIndex; index += 1) {
		const x = successful[index] ?? 0;
		const model = createCake(folder, index, state.theme);
		place(model, x, index);
		replayPositions.push(x);
		replayModels.push(model);
	}

	task.spawn(() => {
		for (let index = startIndex; index < successful.size() && running; index += 1) {
			const savedX = successful[index] ?? 0;
			const model = createCake(folder, index, state.theme);
			replayModels.push(model);
			model.ScaleTo(0.96);
			const begin = getServerTime();
			replayState.start = begin;
			const duration = 1.65;
			while (running && getServerTime() - begin < duration) {
				const elapsed = getServerTime() - begin;
				const x = movingX(replayState, begin + elapsed * 0.55);
				frameModel(model, x, CENTER_HEIGHT + LAYER_HEIGHT * index + 3.6, 0, math.sin(elapsed * 2.1) * 0.07);
				task.wait(1 / 60);
			}
			if (!running) break;
			const fromX = model.GetPivot().Position.X;
			const fallStart = getServerTime();
			while (running && getServerTime() - fallStart < 0.52) {
				const alpha = math.clamp((getServerTime() - fallStart) / 0.52, 0, 1);
				const eased = alpha * alpha * (3 - 2 * alpha);
				const y = CENTER_HEIGHT + LAYER_HEIGHT * index + 3.6 * (1 - eased);
				frameModel(model, fromX + (savedX - fromX) * eased, y, 0, math.sin(alpha * math.pi) * 0.12);
				task.wait(1 / 60);
			}
			if (!running) break;
			place(model, savedX, index);
			model.ScaleTo(1);
			replayPositions.push(savedX);
			replayState.start = getServerTime();
		}

		if (!running) return;
		if (state.phase === "lost") {
			const index = state.positions.size();
			const model = createCake(folder, index, state.theme);
			replayModels.push(model);
			const begin = getServerTime();
			const failedState = { ...replayState, positions: replayPositions, start: begin };
			while (running && getServerTime() - begin < 1.5) {
				const elapsed = getServerTime() - begin;
				const x = movingX(failedState, begin + elapsed * 0.55);
				frameModel(model, x, CENTER_HEIGHT + LAYER_HEIGHT * index, 0, 0);
				task.wait(1 / 60);
			}
			if (!running) return;
			const fallStart = getServerTime();
			const fromX = model.GetPivot().Position.X;
			while (running && getServerTime() - fallStart < 0.52) {
				const alpha = math.clamp((getServerTime() - fallStart) / 0.52, 0, 1);
				const eased = alpha * alpha * (3 - 2 * alpha);
				const y = CENTER_HEIGHT + LAYER_HEIGHT * index + 3.6 * (1 - eased);
				frameModel(model, fromX + (state.lastX - fromX) * eased, y, 0, math.sin(alpha * math.pi) * 0.16);
				task.wait(1 / 60);
			}
			if (!running) return;
			place(model, state.lastX, index);
			replayPositions.push(state.lastX);
			const collapseStart = getServerTime();
			while (running && getServerTime() - collapseStart < 1.18) {
				const elapsed = getServerTime() - collapseStart;
				for (let layer = 0; layer < replayModels.size(); layer += 1) {
					const placedModel = replayModels[layer];
					const baseX = replayPositions[layer] ?? state.lastX;
					if (!placedModel || elapsed < layer * 0.045) continue;
					const alpha = math.clamp((elapsed - layer * 0.045) / 0.82, 0, 1);
					const arc = math.sin(math.pi * alpha);
					const side = layer % 2 === 0 ? 1 : -1;
					const x = baseX + side * (alpha * 3.2 + arc * 1.2);
					const y = (CENTER_HEIGHT + LAYER_HEIGHT * layer) * (1 - alpha) - alpha * 2.8 + arc * 1.45;
					frameModel(placedModel, x, y, arc * 1.7, side * alpha * math.pi * 2.4);
				}
				task.wait(1 / 60);
			}
		} else if (state.phase === "won") {
			const crown = createCrown(folder);
			crown.PivotTo(new CFrame(replayPositions[replayPositions.size() - 1] ?? 0, LAYER_HEIGHT * replayPositions.size(), 0));
			task.wait(1.15);
		}
		if (running) finish();
	});

	return { stop: finish };
}
