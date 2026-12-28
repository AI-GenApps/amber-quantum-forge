import {
	CAKE_MILESTONE,
	createState,
	dropCake,
	retryRound,
	type State,
	withTeam,
} from "../shared/rules";
import { CAKE_REQUEST_INTERVAL, isRequestAllowed } from "../shared/request-limit";
import { CAKE_RIVAL_UPDATE_INTERVAL, selectCakeRivals, type CakeRivalCandidate } from "../shared/social";
import { defaultCakeThemeId, isCakeThemeId } from "../shared/themes";
import { progression } from "./progression-service";

type Action = "sync" | "drop" | "retry";
type AnalyticsProgress = { firstDrop: boolean; stackThree: boolean; finished: boolean; replayed: boolean };
type GameSnapshot = State & { progressionReady: boolean };

const players = game.GetService("Players");
players.CharacterAutoLoads = false;
const replicatedStorage = game.GetService("ReplicatedStorage");
const workspace = game.GetService("Workspace");
const runService = game.GetService("RunService");
const analyticsService = game.GetService("AnalyticsService");
const sessions = new Map<number, State>();
const analyticsProgress = new Map<number, AnalyticsProgress>();
const initializedProgress = new Set<number>();
const lastRequestAt = new Map<number, number>();
let teamTotal = 0;
let lastRivalBroadcastAt = 0;

function createRemote(name: string): RemoteEvent {
	const prior = replicatedStorage.FindFirstChild(name);
	prior?.Destroy();
	const remote = new Instance("RemoteEvent");
	remote.Name = name;
	remote.Parent = replicatedStorage;
	return remote;
}

const remote = createRemote("CakeAction");
const rivalRemote = createRemote("CakeRivals");

function isFiniteNumber(value: unknown): value is number {
	return typeIs(value, "number") && value - value === 0;
}

function isAction(value: unknown): value is Action {
	return value === "sync" || value === "drop" || value === "retry";
}

function isRevision(value: unknown): value is number {
	return isFiniteNumber(value) && value >= 0 && value % 1 === 0;
}

function profileState(player: Player, now: number): State | undefined {
	const profile = progression.getProfile(player);
	if (!profile) return undefined;
	const best = profile.bestScores["best-stack"] ?? 0;
	const storedCakes = profile.progress.cakesCompleted;
	const cakesCompleted = isFiniteNumber(storedCakes) && storedCakes >= 0 ? math.floor(storedCakes) : 0;
	const selectedTheme = profile.equipped.theme;
	const theme = isCakeThemeId(selectedTheme) && (selectedTheme === defaultCakeThemeId || profile.owned[selectedTheme] === true)
		? selectedTheme
		: defaultCakeThemeId;
	return createState(now, best, teamTotal, theme, cakesCompleted);
}

function getProgress(userId: number): AnalyticsProgress {
	let progress = analyticsProgress.get(userId);
	if (!progress) {
		progress = { firstDrop: false, stackThree: false, finished: false, replayed: false };
		analyticsProgress.set(userId, progress);
	}
	return progress;
}

function logOnboardingStep(player: Player, step: number, stepName: string): void {
	if (runService.IsStudio()) return;
	pcall(() => analyticsService.LogOnboardingFunnelStepEvent(player, step, stepName, {}));
}

function logProgress(player: Player, state: State): void {
	const progress = getProgress(player.UserId);
	if (state.score >= 1 && !progress.firstDrop) {
		progress.firstDrop = true;
		logOnboardingStep(player, 1, "First Cake Dropped");
	}
	if (state.score >= 3 && !progress.stackThree) {
		progress.stackThree = true;
		logOnboardingStep(player, 2, "Stacked Three Layers");
	}
	if (state.cakesCompleted > 0 && !progress.finished) {
		progress.finished = true;
		logOnboardingStep(player, 3, "Crowned the First Cake");
	}
}

function logRetry(player: Player): void {
	if (runService.IsStudio()) return;
	pcall(() => analyticsService.LogCustomEvent(player, "WobblecakeRetry", 1, {}));

	const progress = getProgress(player.UserId);
	if (progress.finished && !progress.replayed) {
		progress.replayed = true;
		logOnboardingStep(player, 4, "Stacked Another Cake");
	}
}

function currentState(player: Player, now: number): State {
	let state = sessions.get(player.UserId);
	if (!state) {
		state = createState(now, 0, teamTotal);
		sessions.set(player.UserId, state);
	}
	if (!initializedProgress.has(player.UserId) && progression.isReady(player)) {
		state = profileState(player, now) ?? state;
		initializedProgress.add(player.UserId);
	}
	state = withTeam(state, teamTotal);
	sessions.set(player.UserId, state);
	return state;
}

function sendState(player: Player, now: number): void {
	const state = currentState(player, now);
	const payload: GameSnapshot = { ...state, progressionReady: progression.isReady(player) };
	remote.FireClient(player, payload);
}

function broadcastTeam(now: number): void {
	for (const player of players.GetPlayers()) sendState(player, now);
}

function rivalCandidates(now: number): CakeRivalCandidate[] {
	const candidates: CakeRivalCandidate[] = [];
	for (const player of players.GetPlayers()) {
		const state = currentState(player, now);
		if (state.score < 1) continue;
		candidates.push({
			userId: player.UserId,
			displayName: player.DisplayName,
			theme: state.theme,
			phase: state.phase,
			positions: state.positions,
			score: state.score,
			best: state.best,
			revision: state.revision,
		});
	}
	return candidates;
}

function broadcastRivals(now: number): void {
	const candidates = rivalCandidates(now);
	for (const player of players.GetPlayers()) {
		rivalRemote.FireClient(player, selectCakeRivals(candidates, player.UserId));
	}
}

function canProcessRequest(userId: number, now: number): boolean {
	const previous = lastRequestAt.get(userId);
	if (!isRequestAllowed(previous, now, CAKE_REQUEST_INTERVAL)) return false;
	lastRequestAt.set(userId, now);
	return true;
}

function persistBest(player: Player, state: State): void {
	if (state.best <= 0 || !progression.isReady(player)) return;
	task.spawn(() => progression.recordBest(player, "best-stack", state.best));
}

function persistCake(player: Player, state: State): void {
	if (!progression.isReady(player)) return;
	const eventId = `cake-quake:${player.UserId}:run:${state.round}:cake:${state.cakesCompleted}`;
	task.spawn(() => {
		progression.award(player, 24, eventId);
		progression.updateProgress(player, (current) => {
			const previous = current.cakesCompleted;
			const count = isFiniteNumber(previous) && previous >= 0 ? math.floor(previous) : 0;
			return { ...current, cakesCompleted: math.max(count, state.cakesCompleted) };
		});
	});
}

function onPlayerAdded(player: Player): void {
	player.Character?.Destroy();
	sessions.set(player.UserId, createState(workspace.GetServerTimeNow(), 0, teamTotal));
	analyticsProgress.set(player.UserId, { firstDrop: false, stackThree: false, finished: false, replayed: false });
	sendState(player, workspace.GetServerTimeNow());
	task.spawn(() => {
		while (player.Parent && !progression.isReady(player)) task.wait(1);
		if (player.Parent) sendState(player, workspace.GetServerTimeNow());
	});
}

players.PlayerAdded.Connect(onPlayerAdded);
players.PlayerRemoving.Connect((player) => {
	sessions.delete(player.UserId);
	analyticsProgress.delete(player.UserId);
	initializedProgress.delete(player.UserId);
	lastRequestAt.delete(player.UserId);
});

for (const player of players.GetPlayers()) onPlayerAdded(player);

remote.OnServerEvent.Connect((player, action: unknown, revision: unknown, clientTime: unknown) => {
	const now = workspace.GetServerTimeNow();
	const state = currentState(player, now);
	if (!canProcessRequest(player.UserId, now)) return;
	if (!progression.isReady(player)) return sendState(player, now);
	if (!isAction(action)) return sendState(player, now);
	if (action === "sync") return sendState(player, now);
	if (!isRevision(revision) || revision !== state.revision) return sendState(player, now);

	if (action === "drop") {
		if (!isFiniteNumber(clientTime)) return sendState(player, now);
		const result = dropCake(state, clientTime, now);
		if (!result.accepted) return sendState(player, now);

		let nextState = result.state;
		sessions.set(player.UserId, nextState);
		logProgress(player, nextState);
		if (nextState.best > state.best) persistBest(player, nextState);
		if (nextState.cakesCompleted > state.cakesCompleted) persistCake(player, nextState);

		if (result.landed) {
			teamTotal += 1;
			nextState = withTeam(nextState, teamTotal);
			sessions.set(player.UserId, nextState);
			if (result.teamMilestone) broadcastTeam(now);
			else sendState(player, now);
			return;
		}

		persistBest(player, nextState);
		sendState(player, now);
		return;
	}

	const profile = progression.getProfile(player);
	const nextState = retryRound(state, now, profile?.owned ?? {}, profile?.equipped.theme);
	if (!nextState) return sendState(player, now);

	const updatedState = withTeam(nextState, teamTotal);
	sessions.set(player.UserId, updatedState);
	logRetry(player);
	sendState(player, now);
});

runService.Heartbeat.Connect(() => {
	const now = workspace.GetServerTimeNow();
	if (now - lastRivalBroadcastAt < CAKE_RIVAL_UPDATE_INTERVAL) return;
	lastRivalBroadcastAt = now;
	broadcastRivals(now);
});
