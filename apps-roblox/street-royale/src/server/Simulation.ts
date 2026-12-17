import {
	addDamage,
	advance,
	newRun,
	ParcelHopConfig,
	sanitizeControl,
	type Point,
	type Run,
} from "../shared/ParcelHop";
import { vehicleForId } from "../shared/vehicle-catalog";
import { driveDelta, steeringYawDelta } from "../shared/driving";
import { collides, moveCar, setObjective, type WorldState } from "./World";

export type PlayerState = {
	player: Player;
	slot: number;
	world: WorldState;
	run?: Run;
	runCount: number;
	paidRun: boolean;
	runId?: string;
	position: Point;
	speed: number;
	yaw: number;
	wheelRotation: number;
	input: { throttle: number; steer: number };
	lastCollisionAt: number;
	lastInputAt: number;
	lastReadyAt: number;
	lastStartAt: number;
	lastStatusAt: number;
	characterConnection?: RBXScriptConnection;
};

function clamp(value: number, low: number, high: number): number {
	return math.max(low, math.min(high, value));
}

export function reset(state: PlayerState, now: number): void {
	state.run = newRun(now, state.runCount);
	state.runCount += 1;
	state.position = { x: ParcelHopConfig.start.x, z: ParcelHopConfig.start.z };
	state.speed = 0;
	state.yaw = 0;
	state.wheelRotation = 0;
	state.input = { throttle: 0, steer: 0 };
	state.lastCollisionAt = -1_000_000_000;
	state.paidRun = false;
	moveCar(state.world, state.position, state.yaw);
	setObjective(state.world, state.run.phase, state.run.routeId);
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
	const vehicle = vehicleForId(state.world.vehicleId);
	if (math.abs(throttle) > 0.01) {
		state.speed = clamp(state.speed + throttle * vehicle.acceleration * delta, -8, vehicle.topSpeed);
	} else {
		const friction = 11 * delta;
		if (math.abs(state.speed) <= friction) {
			state.speed = 0;
		} else {
			const direction = state.speed >= 0 ? 1 : -1;
			state.speed -= direction * friction;
		}
	}
	state.yaw = steeringYawDelta(state.yaw, steer, vehicle.steering, state.speed, vehicle.topSpeed, delta);
	state.wheelRotation += state.speed * delta / 1.2;
	const movement = driveDelta(state.yaw, state.speed, delta);
	let nextPosition = {
		x: state.position.x + movement.x,
		z: state.position.z + movement.z,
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
	state.wheelRotation %= math.pi * 2;
	moveCar(state.world, state.position, state.yaw, state.wheelRotation, steer, state.speed);
	if (updatedRun.phase !== previousPhase) {
		setObjective(state.world, updatedRun.phase, updatedRun.routeId);
		return true;
	}
	return false;
}
