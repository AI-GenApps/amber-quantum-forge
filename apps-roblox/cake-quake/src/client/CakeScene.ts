import { MAX_VISIBLE_LAYERS, movingX } from "../shared/rules";
import { defaultCakeThemeId } from "../shared/themes";
import { createCake, createCrown, createStage } from "./art";
import { collapseTower } from "./Collapse";
import type { GameState } from "./GameState";
import { cue } from "./Music";

const Workspace = game.GetService("Workspace");
const TweenService = game.GetService("TweenService");
const Lighting = game.GetService("Lighting");
const LAYER_HEIGHT = 1.75;
const CAKE_CENTER_HEIGHT = 0.875;

function makeFolder(parent: Instance, name: string): Folder {
	const folder = new Instance("Folder");
	folder.Name = name;
	folder.Parent = parent;
	return folder;
}

function makeGuideDot(parent: Folder, name: string): Part {
	const dot = new Instance("Part");
	dot.Name = name;
	dot.Shape = Enum.PartType.Ball;
	dot.Size = new Vector3(0.14, 0.14, 0.14);
	dot.Material = Enum.Material.Neon;
	dot.Color = Color3.fromRGB(108, 228, 204);
	dot.Transparency = 0.42;
	dot.Anchored = true;
	dot.CanCollide = false;
	dot.CanTouch = false;
	dot.CanQuery = false;
	dot.CastShadow = false;
	dot.Parent = parent;
	return dot;
}

export type CakeScene = {
	root: Folder;
	stack: Folder;
	applyState: (state: GameState) => void;
	step: (state: GameState, now: number) => number;
	setStackVisible: (visible: boolean) => void;
	destroy: () => void;
};

export function createCakeScene(): CakeScene {
	Lighting.Ambient = Color3.fromRGB(235, 228, 255);
	Lighting.OutdoorAmbient = Color3.fromRGB(255, 240, 225);
	const root = makeFolder(Workspace, "CakeQuakeClient");
	const stage = makeFolder(root, "BakeryStage");
	const stack = makeFolder(root, "CakeStack");
	const guides = makeFolder(root, "DottedGuides");
	const effects = makeFolder(root, "CakeEffects");
	const animationValues = makeFolder(root, "AnimationValues");
	createStage(stage, defaultCakeThemeId);

	const horizontalDots: Part[] = [];
	for (let index = 0; index <= 16; index += 1) horizontalDots.push(makeGuideDot(guides, `SwingGuide${index}`));
	const verticalDots: Part[] = [];
	for (let index = 0; index <= 18; index += 1) verticalDots.push(makeGuideDot(guides, `PlumbGuide${index}`));
	const settled = new Map<number, Model>();
	const tweens: Tween[] = [];
	const drivers: CFrameValue[] = [];
	const connections: RBXScriptConnection[] = [];
	let activeModel: Model | undefined;
	let stateRound = -1;
	let stateTheme = defaultCakeThemeId;
	let renderedPositions: number[] = [];
	let renderedScore = 0;
	let hasState = false;
	let lostRevision = -1;
	let crownCountShown = 0;
	let progressionWasReady = false;
	let stackVisible = true;
	let guidesShouldShow = true;

	const releaseAnimations = (): void => {
		for (const tween of tweens) tween.Cancel();
		for (const connection of connections) connection.Disconnect();
		for (const driver of drivers) driver.Destroy();
		table.clear(tweens);
		table.clear(connections);
		table.clear(drivers);
	};

	const animatePivot = (model: Model, destination: CFrame, duration: number, complete?: () => void): void => {
		const driver = new Instance("CFrameValue");
		driver.Name = "PivotAnimation";
		driver.Value = model.GetPivot();
		driver.Parent = animationValues;
		const propertyConnection = driver.GetPropertyChangedSignal("Value").Connect(() => {
			if (model.Parent) model.PivotTo(driver.Value);
		});
		const tween = TweenService.Create(driver, new TweenInfo(duration, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), { Value: destination });
		let completeConnection: RBXScriptConnection;
		completeConnection = tween.Completed.Connect((playbackState) => {
			propertyConnection.Disconnect();
			completeConnection.Disconnect();
			if (driver.Parent) driver.Destroy();
			if (playbackState === Enum.PlaybackState.Completed && model.Parent) {
				model.PivotTo(destination);
				complete?.();
			}
		});
		drivers.push(driver);
		tweens.push(tween);
		connections.push(propertyConnection, completeConnection);
		tween.Play();
	};

	const resetStack = (): void => {
		releaseAnimations();
		for (const child of stack.GetChildren()) child.Destroy();
		settled.clear();
		activeModel = undefined;
		renderedPositions = [];
		renderedScore = 0;
		lostRevision = -1;
		for (const child of effects.GetChildren()) child.Destroy();
	};

	const makeLayer = (index: number, theme: string): Model => createCake(stack, index, theme);

	const layerCFrame = (x: number, index: number): CFrame => new CFrame(x, CAKE_CENTER_HEIGHT + LAYER_HEIGHT * index, 0);

	const settleLayer = (model: Model, index: number, x: number, verdict: GameState["verdict"]): void => {
		const target = layerCFrame(x, index);
		const tilt = verdict === "perfect" ? 0 : verdict === "close" ? (x >= 0 ? -0.1 : 0.1) : (x >= 0 ? 0.035 : -0.035);
		model.ScaleTo(0.92);
		const bounce = target.mul(new CFrame(0, 0.22, 0)).mul(CFrame.Angles(0, 0, tilt));
		animatePivot(model, bounce, 0.2, () => {
			model.ScaleTo(1);
			animatePivot(model, target, 0.14, () => {
				if (verdict === "perfect" && model.Parent) {
					animatePivot(model, target.mul(CFrame.Angles(0, 0, x >= 0 ? 0.065 : -0.065)), 0.11, () => animatePivot(model, target, 0.13));
				}
			});
		});
	};

	const showCrown = (state: GameState): void => {
		if (state.score === 0) return;
		const x = state.lastX;
		const crownModel = createCrown(stack);
		const target = new CFrame(x, LAYER_HEIGHT * state.score, 0);
		crownModel.PivotTo(target.mul(new CFrame(0, 4, 0)).mul(CFrame.Angles(0, 0, -0.3)));
		cue("success");
		animatePivot(crownModel, target, 0.56, () => {
			if (crownModel.Parent) {
				animatePivot(crownModel, target.mul(CFrame.Angles(0, 0, 0.08)), 0.16, () => {
					if (crownModel.Parent) animatePivot(crownModel, target, 0.18);
				});
			}
		});
		task.delay(3.5, () => {
			if (crownModel.Parent) crownModel.Destroy();
		});
	};

	const applyState = (incoming: GameState): void => {
		guidesShouldShow = incoming.phase === "playing";
		guides.Parent = stackVisible && guidesShouldShow ? root : undefined;
		if (incoming.round !== stateRound || incoming.score < renderedScore) resetStack();
		if (incoming.theme !== stateTheme) {
			for (const child of stage.GetChildren()) child.Destroy();
			createStage(stage, incoming.theme);
		}
		const startLayer = incoming.score - incoming.positions.size();
		for (const [layer, model] of settled) {
			if (layer < startLayer) {
				model.Destroy();
				settled.delete(layer);
			}
		}
		for (let index = 0; index < incoming.positions.size(); index += 1) {
			const x = incoming.positions[index];
			if (x === undefined) continue;
			const layer = startLayer + index;
			const oldModel = settled.get(layer);
			if (oldModel) {
				if (renderedPositions[index + (startLayer - (renderedScore - renderedPositions.size()))] !== x) oldModel.PivotTo(layerCFrame(x, layer));
				continue;
			}
			const isNewTop = layer === incoming.score - 1;
			const model = isNewTop && activeModel ? activeModel : makeLayer(layer, incoming.theme);
			if (isNewTop && activeModel) activeModel = undefined;
			model.Name = `PlacedLayer${layer + 1}`;
			settled.set(layer, model);
			if (hasState && isNewTop) {
				settleLayer(model, layer, x, incoming.verdict);
				cue("action");
			} else model.PivotTo(layerCFrame(x, layer));
		}
		renderedPositions = [...incoming.positions];
		renderedScore = incoming.score;
		stateRound = incoming.round;
		stateTheme = incoming.theme;
		if (!progressionWasReady && incoming.progressionReady) crownCountShown = incoming.cakesCompleted;
		else if (incoming.cakesCompleted > crownCountShown) {
			crownCountShown = incoming.cakesCompleted;
			showCrown(incoming);
		}
		progressionWasReady = incoming.progressionReady;
		if (incoming.phase === "lost" && lostRevision !== incoming.revision) {
			lostRevision = incoming.revision;
			const index = incoming.score;
			let missed = activeModel;
			if (!missed) missed = makeLayer(index, incoming.theme);
			activeModel = undefined;
			const tower: Model[] = [];
			for (let layer = 0; layer < incoming.positions.size(); layer += 1) {
				const placed = settled.get(startLayer + layer);
				if (placed) tower.push(placed);
			}
			tower.push(missed);
			const positions = [...incoming.positions, incoming.lastX];
			animatePivot(missed, layerCFrame(incoming.lastX, index), 0.2, () => collapseTower(effects, tower, positions, incoming.lastX, incoming.theme, startLayer));
		}
		hasState = true;
	};

	const step = (state: GameState, now: number): number => {
		const camera = Workspace.CurrentCamera;
		const activeX = state.phase === "playing" ? movingX(state, now) : state.lastX;
		const layerIndex = state.score;
		const landingHeight = CAKE_CENTER_HEIGHT + LAYER_HEIGHT * layerIndex;
		const lift = math.max(3.5, 6.5 - layerIndex * 0.43);
		const activeHeight = landingHeight + lift;
		for (let index = 0; index < horizontalDots.size(); index += 1) {
			const dot = horizontalDots[index];
			if (!dot) continue;
			dot.Position = new Vector3(-8 + index, landingHeight, -3.45);
			dot.Transparency = 0.42 + (index % 2) * 0.12;
		}
		for (let index = 0; index < verticalDots.size(); index += 1) {
			const dot = verticalDots[index];
			if (!dot) continue;
			const y = landingHeight + index * 0.8;
			dot.Position = new Vector3(0, y, -3.4);
			dot.Transparency = y <= activeHeight ? 0.55 : 1;
		}
		if (state.phase === "playing" && now >= state.start) {
			if (!activeModel) activeModel = makeLayer(state.score, state.theme);
			activeModel.Name = "SwingingCakeLayer";
			activeModel.PivotTo(new CFrame(activeX, activeHeight, 0));
		}
		if (camera) {
			const viewport = camera.ViewportSize;
			const aspect = viewport.X / math.max(viewport.Y, 1);
			const towerClearance = 20 + math.min(state.positions.size(), MAX_VISIBLE_LAYERS) * 0.45;
			const verticalSpan = math.max(towerClearance, 24 / math.max(aspect, 0.42));
			camera.CameraType = Enum.CameraType.Scriptable;
			const focusY = 4.5 + math.max(0, state.score - MAX_VISIBLE_LAYERS / 2) * LAYER_HEIGHT;
			const distance = 42;
			camera.FieldOfView = math.deg(2 * math.atan(verticalSpan / (2 * distance)));
			camera.CFrame = CFrame.lookAt(new Vector3(0, focusY + 12, distance), new Vector3(0, focusY, 0));
			camera.Focus = new CFrame(0, focusY, 0);
		}
		return activeX;
	};

	const setStackVisible = (visible: boolean): void => {
		stackVisible = visible;
		stack.Parent = stackVisible ? root : undefined;
		guides.Parent = stackVisible && guidesShouldShow ? root : undefined;
		effects.Parent = stackVisible ? root : undefined;
	};

	const destroy = (): void => {
		releaseAnimations();
		root.Destroy();
	};

	return { root, stack, applyState, step, setStackVisible, destroy };
}
