import {
    createState,
    dropCake,
    retryRound,
    type State,
    withTeam,
} from "../shared/rules";

type Action = "sync" | "drop" | "retry";
type AnalyticsProgress = { firstDrop: boolean; stackThree: boolean; finished: boolean; replayed: boolean };

const players = game.GetService("Players");
players.CharacterAutoLoads = false;
const replicatedStorage = game.GetService("ReplicatedStorage");
const workspace = game.GetService("Workspace");
const runService = game.GetService("RunService");
const analyticsService = game.GetService("AnalyticsService");
const sessions = new Map<number, State>();
const analyticsProgress = new Map<number, AnalyticsProgress>();
const lastRequestAt = new Map<number, number>();
const requestInterval = 0.1;
let teamTotal = 0;

const priorRemote = replicatedStorage.FindFirstChild("CakeAction");
if (priorRemote) priorRemote.Destroy();
const remote = new Instance("RemoteEvent");
remote.Name = "CakeAction";
remote.Parent = replicatedStorage;

function isFiniteNumber(value: unknown): value is number {
    return typeIs(value, "number") && value - value === 0;
}

function isAction(value: unknown): value is Action {
    return value === "sync" || value === "drop" || value === "retry";
}

function isRevision(value: unknown): value is number {
    return isFiniteNumber(value) && value >= 0 && value % 1 === 0;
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
    if (state.phase === "won" && !progress.finished) {
        progress.finished = true;
        logOnboardingStep(player, 3, "Finished an Eight Layer Stack");
    }
}

function logRetry(player: Player): void {
    if (runService.IsStudio()) return;
    pcall(() => analyticsService.LogCustomEvent(player, "WobblecakeRetry", 1, {}));

    const progress = getProgress(player.UserId);
    if (progress.finished && !progress.replayed) {
        progress.replayed = true;
        logOnboardingStep(player, 4, "Played Again");
    }
}

function currentState(player: Player, now: number): State {
    let state = sessions.get(player.UserId);
    if (!state) {
        state = createState(now, 0, teamTotal);
        sessions.set(player.UserId, state);
    }
    state = withTeam(state, teamTotal);
    sessions.set(player.UserId, state);
    return state;
}

function sendState(player: Player, now: number): void {
    remote.FireClient(player, currentState(player, now));
}

function broadcastTeam(now: number): void {
    for (const player of players.GetPlayers()) sendState(player, now);
}

function canProcessRequest(userId: number, now: number): boolean {
    const previous = lastRequestAt.get(userId);
    if (previous !== undefined && (now < previous || now - previous < requestInterval)) return false;
    lastRequestAt.set(userId, now);
    return true;
}

function onPlayerAdded(player: Player): void {
    player.Character?.Destroy();
    const now = workspace.GetServerTimeNow();
    sessions.set(player.UserId, createState(now, 0, teamTotal));
    analyticsProgress.set(player.UserId, { firstDrop: false, stackThree: false, finished: false, replayed: false });
    sendState(player, now);
}

players.PlayerAdded.Connect(onPlayerAdded);
players.PlayerRemoving.Connect((player) => {
    sessions.delete(player.UserId);
    analyticsProgress.delete(player.UserId);
    lastRequestAt.delete(player.UserId);
});

for (const player of players.GetPlayers()) onPlayerAdded(player);

remote.OnServerEvent.Connect((player, action: unknown, revision: unknown, clientTime: unknown) => {
    const now = workspace.GetServerTimeNow();
    const state = currentState(player, now);
    if (!canProcessRequest(player.UserId, now)) return;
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

        if (result.landed) {
            teamTotal += 1;
            nextState = withTeam(nextState, teamTotal);
            sessions.set(player.UserId, nextState);
            broadcastTeam(now);
            return;
        }

        remote.FireClient(player, nextState);
        return;
    }

    const nextState = retryRound(state, now);
    if (!nextState) return sendState(player, now);

    const updatedState = withTeam(nextState, teamTotal);
    sessions.set(player.UserId, updatedState);
    logRetry(player);
    remote.FireClient(player, updatedState);
});
