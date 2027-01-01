import { UniversalCamera } from "@babylonjs/core/Cameras/universalCamera.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { CarPose } from "@city-drive/app/src/game/interpolate";
import { rotateVec } from "@city-drive/core";
import { rightOf, type Track } from "@city-racer/core";

export const FLYOVER_SECONDS = 5;

const FOV_SLOW = 0.85;
const FOV_FAST = 1.15;
const HEIGHT = 2.5;
const LOOK_AHEAD = 9;
const NEAR_DISTANCE = 6.8;
const FAR_DISTANCE = 8.2;
const DRIFT_FOLLOW = 0.6;
const WALL_MARGIN = 0.4;

export interface ChaseCamera {
  readonly camera: UniversalCamera;
  /** Jump behind the car on the next update. */
  snap(): void;
  update(dt: number, pose: CarPose, velocity: { x: number; z: number }, drifting: boolean): void;
  /** A knock, from the speed (m/s) a wall took off. */
  shake(strength: number): void;
  /** The opening shot, `t` from 0 (out over the harbour) to 1 (behind the car). */
  flyover(t: number, pose: CarPose, tower: { x: number; z: number }): void;
  reducedMotion: boolean;
}

const ease = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function createChaseCamera(scene: Scene, track: Track): ChaseCamera {
  const camera = new UniversalCamera("chase", Vector3.Zero(), scene);
  camera.inputs.clear();
  camera.fov = FOV_SLOW;
  camera.minZ = 0.5;
  camera.maxZ = 3400;

  let heading = { x: 0, z: 1 };
  let placed = false;
  let knock = 0;
  let clock = 0;
  let hint: number | undefined;

  /** Keep the camera between the walls, so no building comes between it and the car. */
  const contained = (x: number, z: number) => {
    const here = track.locate(x, z, hint);
    hint = here.index;
    const offset = Math.min(
      here.right - WALL_MARGIN,
      Math.max(-here.left + WALL_MARGIN, here.offset),
    );
    const r = rightOf(here.tx, here.tz);
    return { x: x + r.x * (offset - here.offset), z: z + r.z * (offset - here.offset) };
  };

  const behind = (pose: CarPose) => {
    const t = Math.min(1, Math.max(0, (pose.speedKmh - 60) / 160));
    const distance = mix(NEAR_DISTANCE, FAR_DISTANCE, t);
    const at = contained(
      pose.position.x - heading.x * distance,
      pose.position.z - heading.z * distance,
    );
    return {
      position: new Vector3(at.x, pose.position.y - 0.9 + HEIGHT, at.z),
      look: new Vector3(
        pose.position.x + heading.x * LOOK_AHEAD,
        pose.position.y + 0.2,
        pose.position.z + heading.z * LOOK_AHEAD,
      ),
      fov: mix(FOV_SLOW, FOV_FAST, t),
    };
  };

  const noseOf = (pose: CarPose) => {
    const f = rotateVec(pose.rotation, { x: 0, y: 0, z: 1 });
    const length = Math.hypot(f.x, f.z) || 1;
    return { x: f.x / length, z: f.z / length };
  };

  const chase: ChaseCamera = {
    camera,
    reducedMotion: false,
    snap() {
      placed = false;
      hint = undefined;
    },
    shake(strength) {
      if (!chase.reducedMotion) knock = Math.max(knock, Math.min(0.25, strength * 0.015));
    },
    update(dt, pose, velocity, drifting) {
      clock += dt;
      let wanted = noseOf(pose);
      const speed = Math.hypot(velocity.x, velocity.z);
      if (drifting && speed > 3) {
        wanted = {
          x: mix(wanted.x, velocity.x / speed, DRIFT_FOLLOW),
          z: mix(wanted.z, velocity.z / speed, DRIFT_FOLLOW),
        };
      }
      const k = placed ? 1 - Math.exp(-7 * dt) : 1;
      const x = mix(heading.x, wanted.x, k);
      const z = mix(heading.z, wanted.z, k);
      const length = Math.hypot(x, z) || 1;
      heading = { x: x / length, z: z / length };
      const view = behind(pose);
      placed = true;
      knock *= Math.exp(-9 * dt);
      view.position.x += Math.sin(clock * 61) * knock;
      view.position.y += Math.sin(clock * 83) * knock;
      camera.position.copyFrom(view.position);
      camera.setTarget(view.look);
      camera.fov += (view.fov - camera.fov) * (dt > 0 ? 1 - Math.exp(-5 * dt) : 1);
    },
    flyover(t, pose, tower) {
      heading = noseOf(pose);
      const end = behind(pose);
      const s = ease(Math.min(1, t));
      // From high over the harbour, looking at the tall tower, down to the grid.
      const from = new Vector3(-150, 230, 1050);
      const over = new Vector3(-420, 190, 520);
      const a = Vector3.Lerp(from, over, s);
      const b = Vector3.Lerp(over, end.position, s);
      const home = ease(Math.max(0, (t - 0.55) / 0.45));
      camera.position.copyFrom(Vector3.Lerp(Vector3.Lerp(a, b, s), end.position, home));
      const first = new Vector3(tower.x, 160, tower.z);
      camera.setTarget(Vector3.Lerp(first, end.look, home));
      camera.fov = mix(FOV_SLOW, end.fov, home);
      placed = false;
    },
  };
  return chase;
}
