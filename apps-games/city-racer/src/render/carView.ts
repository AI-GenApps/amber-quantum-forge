import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { CarPose } from "@city-drive/app/src/game/interpolate";
import type { CarSpec } from "@city-drive/core";
import { buildCar, PAINT_RED, RIDE } from "./carModel";
import { patchesOf } from "./patches";

export interface CarView {
  update(pose: CarPose, braking: boolean, shaded: boolean): void;
  triangles: number;
  /** High adds the brake light on the road. */
  setGlow(on: boolean): void;
}

/** Above this the rims are drawn blurred. */
const BLUR_KMH = 90;

export const yawOf = (q: { x: number; y: number; z: number; w: number }) =>
  Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.x * q.x + q.y * q.y));

export function buildCarView(
  scene: Scene,
  spec: CarSpec,
  still: () => boolean = () => false,
): CarView {
  const meshes = buildCar(scene);
  const root = new TransformNode("car", scene);
  root.rotationQuaternion = Quaternion.Identity();
  // The body alone leans; the wheels stay with the car.
  const sprung = new TransformNode("car-sprung", scene);
  sprung.parent = root;
  sprung.position.y = -RIDE;
  meshes.body.parent = sprung;
  for (const mesh of [meshes.wheels, meshes.blurred, meshes.calipers]) mesh.parent = root;
  // Not on the leaning body: its dip would push the light under the road.
  meshes.brakeGlow.parent = root;
  meshes.brakeGlow.position.y = 0.03 - RIDE;
  const identity = new Float32Array(16);
  Matrix.Identity().copyToArray(identity);
  meshes.body.thinInstanceSetBuffer("matrix", identity, 16, false);

  const wheelMatrices = new Float32Array(spec.wheels.length * 16);
  const caliperMatrices = new Float32Array(spec.wheels.length * 16);
  meshes.wheels.thinInstanceSetBuffer("matrix", wheelMatrices, 16, false);
  meshes.blurred.thinInstanceSetBuffer("matrix", wheelMatrices, 16, false);
  meshes.calipers.thinInstanceSetBuffer("matrix", caliperMatrices, 16, false);
  const state = new Float32Array([...PAINT_RED, 0]);
  meshes.body.thinInstanceSetBuffer("cityPaint", state, 4, false);
  const patches = patchesOf(scene);
  let roll = 0;
  let pitch = 0;
  let glowing = false;
  let before = 0;

  return {
    triangles: [meshes.body, meshes.wheels, meshes.calipers].reduce(
      (sum, mesh) => sum + (mesh.getTotalIndices() / 3) * mesh.thinInstanceCount,
      0,
    ),
    setGlow(on) {
      glowing = on;
    },
    update(pose, braking) {
      const { position: p, rotation: q } = pose;
      root.position.set(p.x, p.y, p.z);
      root.rotationQuaternion?.set(q.x, q.y, q.z, q.w);
      let steer = 0;
      spec.wheels.forEach((w, i) => {
        const wheel = pose.wheels[i];
        if (!wheel) return;
        const left = w.position.x < 0;
        // Drawn a little wider than the physics wheel, clear of the bodywork.
        const at = new Vector3(
          w.position.x * 1.07,
          w.position.y - wheel.suspensionLength,
          w.position.z,
        );
        const turn = wheel.steering + (left ? Math.PI : 0);
        steer += wheel.steering / 2;
        Matrix.Compose(
          Vector3.One(),
          Quaternion.RotationYawPitchRoll(turn, left ? -wheel.rotation : wheel.rotation, 0),
          at,
        ).copyToArray(wheelMatrices, i * 16);
        Matrix.Compose(Vector3.One(), Quaternion.RotationYawPitchRoll(turn, 0, 0), at).copyToArray(
          caliperMatrices,
          i * 16,
        );
      });
      const fast = Math.abs(pose.speedKmh) > BLUR_KMH;
      meshes.wheels.setEnabled(!fast);
      meshes.blurred.setEnabled(fast);
      meshes.wheels.thinInstanceBufferUpdated("matrix");
      meshes.blurred.thinInstanceBufferUpdated("matrix");
      meshes.calipers.thinInstanceBufferUpdated("matrix");

      const reversing = braking === false && pose.speedKmh < -2;
      const next = (braking ? 1 : 0) + (reversing ? 8 : 0);
      if (next !== before) {
        before = next;
        state[3] = next;
        meshes.body.thinInstanceBufferUpdated("cityPaint");
      }
      meshes.brakeGlow.setEnabled(glowing && braking);

      // Leans out of corners and dips under braking, in the picture only.
      const speed = pose.speedKmh / 3.6;
      const lean = still() ? 0 : Math.max(-0.035, Math.min(0.035, steer * speed * speed * 0.0009));
      const dip = still() || !braking ? 0 : 0.021;
      roll += (lean - roll) * 0.1;
      pitch += (dip - pitch) * 0.12;
      sprung.rotation.set(pitch, 0, roll);
      patches.set(0, p.x, p.z, yawOf(q), 2.35, 4.9);
      patches.commit();
    },
  };
}
