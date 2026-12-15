import { ParcelHopConfig, sanitizeControl, status } from "../shared/ParcelHop";
import { reset, step, type PlayerState } from "./Simulation";
import { buildCell, sitPlayer } from "./World";

const Players = game.GetService("Players");
const ReplicatedStorage = game.GetService("ReplicatedStorage");
const RunService = game.GetService("RunService");
const statusInterval = 0.25;
const inputInterval = 0.025;
const readyInterval = 2;
const startInterval = 0.75;
const initialActionTime = -1_000_000_000;
const states = new Map<Player, PlayerState>();

const oldRemotes = ReplicatedStorage.FindFirstChild("StreetRoyaleRemotes");
oldRemotes?.Destroy();
const remoteFolder = new Instance("Folder");
remoteFolder.Name = "StreetRoyaleRemotes";
remoteFolder.Parent = ReplicatedStorage;

const inputRemote = new Instance("RemoteEvent");
inputRemote.Name = "Input";
inputRemote.Parent = remoteFolder;

const statusRemote = new Instance("RemoteEvent");
statusRemote.Name = "Status";
statusRemote.Parent = remoteFolder;

function sendStatus(player: Player, state: PlayerState): void {
	statusRemote.FireClient(player, { ...status(state.run, os.clock()), coins: state.coins });
}

function freeSlot(): number | undefined {
	const occupied = new Set<number>();
	for (const player of Players.GetPlayers()) {
		const state = states.get(player);
		if (state) {
			occupied.add(state.slot);
		}
	}
	for (let slot = 1; slot <= 32; slot += 1) {
		if (!occupied.has(slot)) {
			return slot;
		}
	}
	return undefined;
}

function seatCharacter(state: PlayerState, character: Model): void {
	task.defer(() => {
		if (character.Parent && state.world.cell.Parent) {
			sitPlayer(state.world, character);
		}
	});
}

function addPlayer(player: Player): void {
	if (states.has(player)) {
		return;
	}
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
		coins: 0,
		paidRun: false,
		position: { x: ParcelHopConfig.start.x, z: ParcelHopConfig.start.z },
		speed: 0,
		yaw: 0,
		wheelRotation: 0,
		input: { throttle: 0, steer: 0 },
		lastCollisionAt: -1_000_000_000,
		lastInputAt: 0,
		lastReadyAt: initialActionTime,
		lastStartAt: initialActionTime,
		lastStatusAt: 0,
	};
	states.set(player, state);
	state.characterConnection = player.CharacterAdded.Connect((character) => seatCharacter(state, character));
	if (player.Character) {
		seatCharacter(state, player.Character);
	}
}

function removePlayer(player: Player): void {
	const state = states.get(player);
	state?.characterConnection?.Disconnect();
	state?.world.cell.Destroy();
	states.delete(player);
}

inputRemote.OnServerEvent.Connect((player, action, throttle, steer) => {
	const state = states.get(player);
	if (!state || !typeIs(action, "string")) {
		return;
	}
	const now = os.clock();
	if (action === "ready") {
		if (now - state.lastReadyAt < readyInterval) {
			return;
		}
		state.lastReadyAt = now;
		sendStatus(player, state);
		return;
	}
	if (action === "start") {
		if (now - state.lastStartAt < startInterval) {
			return;
		}
		state.lastStartAt = now;
		if (state.run && (state.run.phase === "toPickup" || state.run.phase === "toDropoff")) {
			return;
		}
		reset(state, now);
		sendStatus(player, state);
		return;
	}
	if (action === "input") {
		if (now - state.lastInputAt < inputInterval) {
			return;
		}
		state.lastInputAt = now;
		if (!state.run || (state.run.phase !== "toPickup" && state.run.phase !== "toDropoff")) {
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
	for (const player of Players.GetPlayers()) {
		const state = states.get(player);
		if (!state) {
			continue;
		}
		const phaseChanged = step(state, delta, now);
		if (phaseChanged && state.run?.phase === "complete" && !state.paidRun) {
			state.coins += state.run.reward;
			state.paidRun = true;
		}
		if (state.run?.phase === "failed" || state.run?.phase === "complete") {
			state.input = { throttle: 0, steer: 0 };
		}
		if (phaseChanged || now - state.lastStatusAt >= statusInterval) {
			state.lastStatusAt = now;
			sendStatus(player, state);
		}
	}
});

Players.PlayerAdded.Connect(addPlayer);
Players.PlayerRemoving.Connect(removePlayer);
for (const player of Players.GetPlayers()) {
	addPlayer(player);
}
