import type { CarInput, CarSpec, CarState } from "@city-drive/core";
import { rotateVec } from "@city-drive/core";
import { rightOf, type Track } from "../track/track";

const GRAVITY = 9.81;
const CORNER_G = 1.5;
const BRAKING = 11;
const FORWARD = { x: 0, y: 0, z: 1 };

/**
 * A scripted steering helper: aims at a point up the road and brakes for corners. Used by tests and
 * the dev build's screenshots, not an opponent.
 */
export function createAutopilot(
  track: Track,
  spec: CarSpec,
  topSpeed = spec.topSpeedKmh / 3.6,
): (state: CarState) => CarInput {
  const limits = speedLimits(track, topSpeed);
  const zs = spec.wheels.map((w) => w.position.z);
  const wheelbase = Math.max(...zs) - Math.min(...zs);
  let hint: number | undefined;

  return (state) => {
    const here = track.locate(state.position.x, state.position.z, hint);
    hint = here.index;
    const speed = Math.sqrt(state.velocity.x ** 2 + state.velocity.z ** 2);
    const reach = 6 + speed * 0.3;
    const target = track.at(here.along + reach);
    const nose = rotateVec(state.rotation, FORWARD);
    const length = Math.sqrt(nose.x * nose.x + nose.z * nose.z) || 1;
    const right = rightOf(nose.x / length, nose.z / length);
    const dx = target.x - state.position.x;
    const dz = target.z - state.position.z;
    const across = dx * right.x + dz * right.z;
    const angle = (2 * across * wheelbase) / (dx * dx + dz * dz || 1);
    const grip = (wheelbase * spec.maxLateralG * GRAVITY) / Math.max(speed * speed, 1);
    const limit = Math.min(spec.maxSteerAngle, Math.max(spec.highSpeedSteerAngle, grip));
    const steer = Math.min(1, Math.max(-1, angle / limit));
    const wanted = limits[track.at(here.along + speed * 0.25).index] as number;
    const throttle = speed < wanted - 1 ? 1 : speed > wanted + 1 ? -1 : 0.3;
    return { throttle, steer, handbrake: false };
  };
}

/** The fastest speed at each sample that still leaves room to brake for what follows. */
function speedLimits(track: Track, topSpeed: number): number[] {
  const n = track.count;
  const limits = Array.from({ length: n }, (_, i) => {
    const a = track.direction(i - 2);
    const b = track.direction(i + 2);
    const turn = Math.sqrt((b.x - a.x) ** 2 + (b.z - a.z) ** 2);
    const span = (track.alongAt(i + 2) - track.alongAt(i - 2) + track.length) % track.length;
    const curvature = turn / (span || 1);
    return Math.min(topSpeed, Math.sqrt((CORNER_G * GRAVITY) / Math.max(curvature, 1e-4)));
  });
  for (let k = 2 * n - 1; k >= 0; k--) {
    const i = k % n;
    const next = limits[(i + 1) % n] as number;
    const step = (track.alongAt(i + 1) - track.alongAt(i) + track.length) % track.length;
    limits[i] = Math.min(limits[i] as number, Math.sqrt(next * next + 2 * BRAKING * step));
  }
  return limits;
}
