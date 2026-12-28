import type { Point } from "./ParcelHop";

export function steeringYawDelta(yaw: number, steer: number, steering: number, speed: number, topSpeed: number, delta: number): number {
	const strength = math.max(0.25, math.abs(speed) / topSpeed);
	return yaw - steer * steering * strength * delta;
}

export function driveDelta(yaw: number, speed: number, delta: number): Point {
	return {
		x: -math.sin(yaw) * speed * delta,
		z: -math.cos(yaw) * speed * delta,
	};
}
