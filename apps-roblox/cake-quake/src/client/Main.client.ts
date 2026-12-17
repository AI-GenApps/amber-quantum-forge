import { createCakeScene } from "./CakeScene";
import { type GameState, isGameState } from "./GameState";
import { createHud } from "./Hud";
import { playReplay, type ReplayHandle } from "./Replay";
import { createRivalTowers, isCakeRivalSnapshotList } from "./RivalTowers";

const Players = game.GetService("Players");
const ReplicatedStorage = game.GetService("ReplicatedStorage");
const RunService = game.GetService("RunService");
const StarterGui = game.GetService("StarterGui");
const UserInputService = game.GetService("UserInputService");
const Workspace = game.GetService("Workspace");
const player = Players.LocalPlayer;
const playerGui = player.WaitForChild("PlayerGui") as PlayerGui;
const cakeAction = ReplicatedStorage.WaitForChild("CakeAction") as RemoteEvent;
const hud = createHud(playerGui);
const scene = createCakeScene();
const rivalRemote = ReplicatedStorage.WaitForChild("CakeRivals") as RemoteEvent;
const rivals = createRivalTowers(scene.root);

type GameAction = "sync" | "drop" | "retry";

const connections: RBXScriptConnection[] = [];
let currentState: GameState | undefined;
let pendingAction: GameAction | undefined;
let pendingRevision = -1;
let pendingAt = 0;
let terminalReadyAt = 0;
let replaying = false;
let replaySequence = 0;
let replayHandle: ReplayHandle | undefined;
let lastTeamMilestone = 0;
let currentRivals: unknown = [];
let destroyed = false;

function hideCoreGui(): void {
	pcall(() => StarterGui.SetCoreGuiEnabled(Enum.CoreGuiType.All, false));
	pcall(() => StarterGui.SetCoreGuiEnabled(Enum.CoreGuiType.Chat, true));
	pcall(() => StarterGui.SetCoreGuiEnabled(Enum.CoreGuiType.PlayerList, true));
	const guiService = game.GetService("GuiService") as { TouchControlsEnabled: boolean };
	if (UserInputService.TouchEnabled) pcall(() => (guiService.TouchControlsEnabled = false));
}

function readyToDrop(state: GameState, now: number): boolean {
	return state.progressionReady && state.phase === "playing" && now >= state.start && pendingAction === undefined && !replaying;
}

function progressionPanelVisible(): boolean {
	const panel = playerGui.FindFirstChild("ProgressionPanel", true);
	return panel?.IsA("GuiObject") === true && panel.Visible;
}

function sendAction(action: GameAction): void {
	if (destroyed || replaying || pendingAction || progressionPanelVisible()) return;
	const state = currentState;
	if (action === "drop" && (!state || !readyToDrop(state, Workspace.GetServerTimeNow()))) return;
	if (action === "retry" && (!state || state.phase !== "lost" || !state.progressionReady)) return;
	const revision = state?.revision ?? 0;
	const now = Workspace.GetServerTimeNow();
	pendingAction = action;
	pendingRevision = revision;
	pendingAt = now;
	cakeAction.FireServer(action, revision, now);
}

function setReplay(active: boolean): void {
	if (!currentState || currentState.phase === "playing" || replaying === active || progressionPanelVisible()) return;
	if (!active) {
		replayHandle?.stop();
		return;
	}
	replaying = true;
	const sequence = replaySequence + 1;
	replaySequence = sequence;
	scene.setStackVisible(false);
	hud.render(currentState, false, undefined, true, false);
	replayHandle = playReplay(scene.root, currentState, () => Workspace.GetServerTimeNow(), () => {
		if (sequence !== replaySequence || destroyed) return;
		replayHandle = undefined;
		replaying = false;
		scene.setStackVisible(true);
		const state = currentState;
		if (state) {
			scene.applyState(state);
			hud.render(state, false, pendingAction, false, Workspace.GetServerTimeNow() >= terminalReadyAt);
		}
	});
}

function updateHud(state: GameState): void {
	const now = Workspace.GetServerTimeNow();
	hud.render(state, readyToDrop(state, now), pendingAction, replaying, now >= terminalReadyAt);
}

function onState(payload: unknown): void {
	if (!isGameState(payload)) return;
	const previous = currentState;
	currentState = payload;
	if (payload.phase === "playing") terminalReadyAt = 0;
	else if (!previous || previous.phase !== payload.phase) terminalReadyAt = Workspace.GetServerTimeNow() + 1.55;
	if (pendingAction && (pendingAction === "sync" || payload.revision !== pendingRevision)) pendingAction = undefined;
	if (!previous) lastTeamMilestone = math.floor(payload.team / 12);
	else {
		const milestone = math.floor(payload.team / 12);
		if (milestone > lastTeamMilestone && !replaying) hud.emitTeamConfetti();
		lastTeamMilestone = milestone;
		if (payload.cakesCompleted > previous.cakesCompleted) hud.showVerdict("CAKE CROWNED!", Color3.fromRGB(255, 221, 112));
		else if (previous.phase === "playing" && payload.phase === "lost") hud.showVerdict("OH CRUMBS!", Color3.fromRGB(255, 133, 126));
		else if (payload.verdict !== previous.verdict) {
			const verdictText = payload.verdict === "perfect" ? "PERFECT!" : payload.verdict === "close" ? "CLOSE ONE!" : payload.verdict === "good" ? "NICE DROP!" : undefined;
			const color = payload.verdict === "perfect" ? Color3.fromRGB(255, 221, 112) : Color3.fromRGB(255, 247, 225);
			if (verdictText) hud.showVerdict(verdictText, color);
		}
	}
	rivals.update(currentRivals, payload.score);
	scene.applyState(payload);
	updateHud(payload);
}

function hideInitialCamera(): void {
	const camera = Workspace.CurrentCamera;
	if (!camera) return;
	camera.CameraType = Enum.CameraType.Scriptable;
	camera.FieldOfView = 38;
	camera.CFrame = CFrame.lookAt(new Vector3(0, 14.8, 42), new Vector3(0, 8.9, 0));
}

function cleanup(): void {
	if (destroyed) return;
	destroyed = true;
	replaySequence += 1;
	replayHandle?.stop();
	for (const connection of connections) connection.Disconnect();
	rivals.destroy();
	hud.destroy();
	scene.destroy();
}

hideCoreGui();
hideInitialCamera();
task.delay(0.4, hideCoreGui);
task.delay(1.4, hideCoreGui);
connections.push(cakeAction.OnClientEvent.Connect(onState));
connections.push(rivalRemote.OnClientEvent.Connect((payload: unknown) => {
	if (!isCakeRivalSnapshotList(payload)) return;
	currentRivals = payload;
	rivals.update(payload, currentState?.score ?? 0);
}));
connections.push(hud.dropButton.Activated.Connect(() => sendAction(currentState && currentState.phase !== "playing" ? "retry" : "drop")));
connections.push(hud.retryButton.Activated.Connect(() => sendAction("retry")));
connections.push(hud.replayButton.Activated.Connect(() => setReplay(true)));
connections.push(hud.skipReplayButton.Activated.Connect(() => setReplay(false)));
connections.push(UserInputService.InputBegan.Connect((input, processed) => {
	if (processed || replaying || progressionPanelVisible()) return;
	if (input.UserInputType === Enum.UserInputType.Touch || input.UserInputType === Enum.UserInputType.MouseButton1) sendAction(currentState && currentState.phase !== "playing" ? "retry" : "drop");
	else if (input.KeyCode === Enum.KeyCode.Space || input.KeyCode === Enum.KeyCode.ButtonA) sendAction(currentState && currentState.phase !== "playing" ? "retry" : "drop");
}));
connections.push(RunService.RenderStepped.Connect(() => {
	const state = currentState;
	const now = Workspace.GetServerTimeNow();
	if (pendingAction && now - pendingAt > 1.4) {
		pendingAction = undefined;
		sendAction("sync");
	}
	if (!state) return;
	if (!replaying) scene.step(state, now);
	updateHud(state);
}));
connections.push(script.Destroying.Connect(cleanup));
sendAction("sync");
