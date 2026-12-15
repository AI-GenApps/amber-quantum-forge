import { progression } from "./progression-service";
import { MissionRoutes, missionForRoute, ParcelHopConfig, sanitizeControl, status, type Point } from "../shared/ParcelHop";
import { INPUT_INTERVAL, MAX_SERVER_SLOTS, READY_INTERVAL, RIVAL_INTERVAL, START_INTERVAL, STATUS_INTERVAL, isRateLimited } from "../shared/network-policy";
import { selectStreetRivals, type StreetRivalCandidate } from "../shared/social";
import type { JsonObject, JsonValue } from "../shared/progression";
import { defaultVehicleId, isVehicleId, type VehicleId } from "../shared/vehicle-catalog";
import { reset, step, type PlayerState } from "./Simulation";
import { buildCell, moveCar, setVehicle, sitPlayer } from "./World";

const Players = game.GetService("Players");
const ReplicatedStorage = game.GetService("ReplicatedStorage");
const RunService = game.GetService("RunService");
const HttpService = game.GetService("HttpService");
const initialActionTime = -1_000_000_000;
const states = new Map<Player, PlayerState>();
let lastRivalsAt = 0;

const oldRemotes = ReplicatedStorage.FindFirstChild("StreetRoyaleRemotes");
oldRemotes?.Destroy();
const remoteFolder = new Instance("Folder");
remoteFolder.Name = "StreetRoyaleRemotes";
remoteFolder.Parent = ReplicatedStorage;

function createRemote(name: string): RemoteEvent {
	const remote = new Instance("RemoteEvent");
	remote.Name = name;
	remote.Parent = remoteFolder;
	return remote;
}

const inputRemote = createRemote("Input");
const statusRemote = createRemote("Status");
const rivalsRemote = createRemote("Rivals");

function equippedVehicle(player: Player): VehicleId {
	const profile = progression.getProfile(player);
	const item = profile?.equipped.vehicle;
	return isVehicleId(item) && profile?.owned[item] === true ? item : defaultVehicleId;
}

function syncVehicle(state: PlayerState): void {
	if (!progression.isReady(state.player)) return;
	const vehicleId = equippedVehicle(state.player);
	if (state.world.vehicleId === vehicleId) return;
	setVehicle(state.world, vehicleId);
	moveCar(state.world, state.position, state.yaw, state.wheelRotation, 0, state.speed);
	if (state.player.Character) sitPlayer(state.world, state.player.Character);
}

function sendStatus(player: Player, state: PlayerState): void {
	syncVehicle(state);
	const ready = progression.isReady(player);
	const profile = ready ? progression.getProfile(player) : undefined;
	const routeId = state.run?.routeId ?? MissionRoutes[0].id;
	const score = profile?.bestScores[`delivery:${routeId}`] ?? 0;
	statusRemote.FireClient(player, {
		...status(state.run, os.clock()),
		coins: profile?.coins ?? 0,
		best: score,
		progressionReady: ready,
		vehicleId: state.world.vehicleId,
	});
}

function freeSlot(): number | undefined {
	const occupied = new Set<number>();
	for (const [, state] of states) occupied.add(state.slot);
	for (let slot = 1; slot <= MAX_SERVER_SLOTS; slot += 1) {
		if (!occupied.has(slot)) return slot;
	}
	return undefined;
}

function seatCharacter(state: PlayerState, character: Model): void {
	task.defer(() => {
		if (character.Parent && state.world.cell.Parent) sitPlayer(state.world, character);
	});
}

function addPlayer(player: Player): void {
	if (states.has(player)) return;
	const slot = freeSlot();
	if (slot === undefined) {
		player.Kick("This Street Royale server is full.");
		return;
	}
	const world = buildCell(slot, player.UserId);
	const state: PlayerState = {
		player,
		slot,
		world,
		runCount: 0,
		paidRun: false,
		position: { x: ParcelHopConfig.start.x, z: ParcelHopConfig.start.z },
		speed: 0,
		yaw: 0,
		wheelRotation: 0,
		input: { throttle: 0, steer: 0 },
		lastCollisionAt: initialActionTime,
		lastInputAt: initialActionTime,
		lastReadyAt: initialActionTime,
		lastStartAt: initialActionTime,
		lastStatusAt: 0,
	};
	states.set(player, state);
	state.characterConnection = player.CharacterAdded.Connect((character) => seatCharacter(state, character));
	if (player.Character) seatCharacter(state, player.Character);
}

function removePlayer(player: Player): void {
	const state = states.get(player);
	state?.characterConnection?.Disconnect();
	state?.world.cell.Destroy();
	states.delete(player);
}

function awardDelivery(state: PlayerState, now: number): void {
	const run = state.run;
	const runId = state.runId;
	if (!run || run.phase !== "complete" || state.paidRun || !runId) return;
	state.paidRun = true;
	const score = run.reward * 100 + run.stars * 1_000 + math.floor(status(run, now).timeLeft * 10);
	const eventId = `street-royale:${state.player.UserId}:${runId}:delivery`;
	task.spawn(() => progression.award(state.player, run.reward, eventId));
	task.spawn(() => progression.recordBest(state.player, `delivery:${run.routeId}`, score));
	task.spawn(() => progression.recordBest(state.player, "best-delivery", score));
	task.spawn(() => progression.updateProgress(state.player, (data: Readonly<JsonObject>): JsonObject => {
		const previous = data.deliveriesCompleted;
		const count = typeIs(previous, "number") ? math.max(0, math.floor(previous)) : 0;
		const stars = typeIs(data.bestStars, "number") ? data.bestStars : 0;
		const updatedProgress: Record<string, JsonValue> = {
			...data,
			deliveriesCompleted: count + 1,
			bestStars: math.max(stars, run.stars),
		};
		return updatedProgress;
	}));
}

function distance(from: Point, to: Point): number {
	const x = from.x - to.x;
	const z = from.z - to.z;
	return math.sqrt(x * x + z * z);
}

function routeProgress(state: PlayerState): number {
	const run = state.run;
	if (!run || (run.phase !== "toPickup" && run.phase !== "toDropoff")) return 0;
	const route = missionForRoute(run.routeId);
	if (run.phase === "toPickup") {
		const total = math.max(1, distance(ParcelHopConfig.start, route.pickup));
		return 0.34 * (1 - math.min(1, distance(state.position, route.pickup) / total));
	}
	const total = math.max(1, distance(route.pickup, route.dropoff));
	return 0.34 + 0.66 * (1 - math.min(1, distance(state.position, route.dropoff) / total));
}

function rivalCandidates(): StreetRivalCandidate[] {
	const candidates: StreetRivalCandidate[] = [];
	for (const [player, state] of states) {
		const run = state.run;
		if (!run || (run.phase !== "toPickup" && run.phase !== "toDropoff")) continue;
		candidates.push({
			userId: player.UserId,
			name: player.DisplayName,
			routeId: run.routeId,
			phase: run.phase,
			position: state.position,
			yaw: state.yaw,
			progress: routeProgress(state),
			vehicleId: state.world.vehicleId,
		});
	}
	return candidates;
}

function broadcastRivals(now: number): void {
	if (now - lastRivalsAt < RIVAL_INTERVAL) return;
	lastRivalsAt = now;
	const candidates = rivalCandidates();
	for (const [player, state] of states) {
		rivalsRemote.FireClient(player, selectStreetRivals(candidates, player.UserId, state.run?.routeId));
	}
}

inputRemote.OnServerEvent.Connect((player, action, throttle, steer) => {
	const state = states.get(player);
	if (!state || !typeIs(action, "string")) return;
	const now = os.clock();
	if (action === "ready") {
		if (isRateLimited(state.lastReadyAt, now, READY_INTERVAL)) return;
		state.lastReadyAt = now;
		sendStatus(player, state);
		return;
	}
	if (action === "start") {
		if (isRateLimited(state.lastStartAt, now, START_INTERVAL)) return;
		state.lastStartAt = now;
		if (!progression.isReady(player) || (state.run && (state.run.phase === "toPickup" || state.run.phase === "toDropoff"))) return;
		state.runId = HttpService.GenerateGUID(false);
		reset(state, now);
		sendStatus(player, state);
		return;
	}
	if (action === "input") {
		if (isRateLimited(state.lastInputAt, now, INPUT_INTERVAL)) return;
		state.lastInputAt = now;
		if (!state.run || !progression.isReady(player) || (state.run.phase !== "toPickup" && state.run.phase !== "toDropoff")) {
			state.input = { throttle: 0, steer: 0 };
			return;
		}
		state.input = {
			throttle: typeIs(throttle, "number") ? sanitizeControl(throttle) : 0,
			steer: typeIs(steer, "number") ? sanitizeControl(steer) : 0,
		};
	}
});

RunService.Heartbeat.Connect((delta) => {
	const now = os.clock();
	for (const [player, state] of states) {
		const phaseChanged = step(state, delta, now);
		if (phaseChanged) awardDelivery(state, now);
		if (state.run?.phase === "failed" || state.run?.phase === "complete") state.input = { throttle: 0, steer: 0 };
		if (phaseChanged || now - state.lastStatusAt >= STATUS_INTERVAL) {
			state.lastStatusAt = now;
			sendStatus(player, state);
		}
	}
	broadcastRivals(now);
});

Players.PlayerAdded.Connect(addPlayer);
Players.PlayerRemoving.Connect(removePlayer);
for (const player of Players.GetPlayers()) addPlayer(player);
