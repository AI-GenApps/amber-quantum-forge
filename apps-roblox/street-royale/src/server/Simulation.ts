import {
	addDamage,
	advance,
	newRun,
	ParcelHopConfig,
	sanitizeControl,
	type Point,
	type Run,
} from "../shared/ParcelHop";
import { collides, moveCar, setObjective, type WorldState } from "./World";

export type PlayerState = {
	player: Player;
	slot: number;
	world: WorldState;
	run?: Run;
	coins: number;
	paidRun: boolean;
	position: Point;
	speed: number;
	yaw: number;
	input: { throttle: number; steer: number };
	lastCollisionAt: number;
	lastInputAt: number;
	lastStatusAt: number;
	characterConnection?: RBXScriptConnection;
};

function clamp(value: number, low: number, high: number): number {
	return math.max(low, math.min(high, value));
}

export function reset(state: PlayerState, now: number): void {
	state.run = newRun(now);
	state.position = { x: ParcelHopConfig.start.x, z: ParcelHopConfig.start.z };
	state.speed = 0;
	state.yaw = 0;
	state.input = { throttle: 0, steer: 0 };
	state.lastCollisionAt = -1_000_000_000;
	state.paidRun = false;
	moveCar(state.world, state.position, state.yaw);
	setObjective(state.world, state.run.phase);
}

export function step(state: PlayerState, elapsed: number, now: number): boolean {
	const run = state.run;
	if (!run || (run.phase !== "toPickup" && run.phase !== "toDropoff")) {
		state.speed = 0;
		return false;
	}
	const previousPhase = run.phase;
	const delta = clamp(elapsed, 0, 0.05);
	const throttle = sanitizeControl(state.input.throttle);
	const steer = sanitizeControl(state.input.steer);
	if (math.abs(throttle) > 0.01) {
		state.speed = clamp(state.speed + throttle * 19 * delta, -8, 23);
	} else {
		const friction = 11 * delta;
		if (math.abs(state.speed) <= friction) {
			state.speed = 0;
		} else {
			const direction = state.speed >= 0 ? 1 : -1;
			state.speed -= direction * friction;
		}
	}
	state.yaw += steer * 1.7 * math.max(0.25, math.abs(state.speed) / 23) * delta;
	const heading = CFrame.Angles(0, state.yaw, 0).LookVector;
	let nextPosition = {
		x: state.position.x + heading.X * state.speed * delta,
		z: state.position.z + heading.Z * state.speed * delta,
	};
	let updatedRun = run;
	if (collides(state.world, nextPosition, 5, 7)) {
		state.speed = 0;
		if (now - state.lastCollisionAt >= 0.8) {
			updatedRun = addDamage(updatedRun, now);
			state.lastCollisionAt = now;
		}
		nextPosition = state.position;
	}
	updatedRun = advance(updatedRun, now, state.position, nextPosition);
	state.run = updatedRun;
	state.position = nextPosition;
	moveCar(state.world, state.position, state.yaw);
	if (updatedRun.phase !== previousPhase) {
		setObjective(state.world, updatedRun.phase);
		return true;
	}
	return false;
}
