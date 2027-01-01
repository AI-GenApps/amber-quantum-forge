import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Quaternion } from "@babylonjs/core/Maths/math.vector.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { CarPose } from "@city-drive/app/src/game/interpolate";
import type { CarSpec } from "@city-drive/core";
import { buildCar } from "./carModel";

export interface CarView {
  update(pose: CarPose, braking: boolean, shaded: boolean): void;
  triangles: number;
}

export function buildCarView(scene: Scene, spec: CarSpec): CarView {
  const meshes = buildCar(scene);
  const root = new TransformNode("car", scene);
  root.rotationQuaternion = Quaternion.Identity();
  meshes.body.parent = root;
  meshes.lights.parent = root;
  const hubs = meshes.wheels.map((wheel, i) => {
    const hub = new TransformNode(`hub-${i}`, scene);
    hub.parent = root;
    wheel.parent = hub;
    wheel.rotationQuaternion = null;
    return hub;
  });
  meshes.shadow.rotationQuaternion = Quaternion.Identity();
  const body = meshes.body.material as StandardMaterial;
  const lights = meshes.lights.material as StandardMaterial;
  let tone = 1;

  return {
    triangles: [meshes.body, meshes.lights, ...meshes.wheels, meshes.shadow].reduce(
      (sum, mesh) => sum + mesh.getTotalIndices() / 3,
      0,
    ),
    update(pose, braking, shaded) {
      const { position: p, rotation: q } = pose;
      root.position.set(p.x, p.y, p.z);
      root.rotationQuaternion?.set(q.x, q.y, q.z, q.w);
      spec.wheels.forEach((w, i) => {
        const state = pose.wheels[i];
        const hub = hubs[i];
        const wheel = meshes.wheels[i];
        if (!state || !hub || !wheel) return;
        // Drawn a little wider than the physics wheel, clear of the bodywork.
        hub.position.set(w.position.x * 1.16, w.position.y - state.suspensionLength, w.position.z);
        hub.rotation.y = state.steering;
        wheel.rotation.x = state.rotation;
      });
      meshes.shadow.position.set(p.x, 0.085, p.z);
      // Heading only: the shadow stays flat on the road.
      const yaw = Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.x * q.x + q.y * q.y));
      Quaternion.RotationYawPitchRollToRef(
        yaw,
        0,
        0,
        meshes.shadow.rotationQuaternion as Quaternion,
      );
      // The tint eases as the car passes in and out of building shade.
      tone += ((shaded ? 0.75 : 1) - tone) * 0.08;
      body.diffuseColor = new Color3(tone, tone, tone);
      const glow = braking ? 1.6 : 1;
      lights.emissiveColor.set(glow, glow, glow);
    },
  };
}
