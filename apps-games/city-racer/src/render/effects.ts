import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder.js";
import { CreateIcoSphere } from "@babylonjs/core/Meshes/Builders/icoSphereBuilder.js";
import "@babylonjs/core/Meshes/thinInstanceMesh.js";
import type { Camera } from "@babylonjs/core/Cameras/camera.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { CarPose } from "@city-drive/app/src/game/interpolate";
import { rotateVec } from "@city-drive/core";
import { Builder } from "./geometry";
import { unlit } from "./materials";
import { rgb } from "./palette";

const PUFFS = 48;
const MARKS = 360;
const STREAKS = 22;
const STREAKS_FROM_KMH = 150;

export interface Effects {
  /** `smoking` while the car slides. */
  update(dt: number, pose: CarPose, smoking: boolean, camera: Camera): void;
  /** Streaks off (reduced motion, Low) and how many puffs to use. */
  set(options: { streaks: boolean; puffs: number }): void;
  clear(): void;
}

/** Tyre smoke, fading skid marks and thin air streaks at speed. */
export function buildEffects(scene: Scene): Effects {
  const smoke = CreateIcoSphere("smoke", { radius: 0.5, subdivisions: 1 }, scene);
  const smokeMaterial = unlit(scene, "smoke");
  smokeMaterial.emissiveColor.set(0.92, 0.86, 0.86);
  smokeMaterial.alpha = 0.3;
  smokeMaterial.disableDepthWrite = true;
  smoke.material = smokeMaterial;
  const puffs = new Float32Array(PUFFS * 16);
  const born = Array.from({ length: PUFFS }, () => ({ age: 9, x: 0, z: 0 }));
  smoke.thinInstanceSetBuffer("matrix", puffs, 16, false);
  smoke.alwaysSelectAsActiveMesh = true;
  smoke.setEnabled(false);

  const marks = new Builder();
  for (let i = 0; i < MARKS; i++)
    marks.quad([0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], rgb("#15121C"), 0);
  const markMaterial = unlit(scene, "skid");
  markMaterial.zOffset = -8;
  markMaterial.backFaceCulling = false;
  markMaterial.disableDepthWrite = true;
  const skids = marks.mesh("skids", scene, markMaterial, true);
  skids.hasVertexAlpha = true;
  skids.alwaysSelectAsActiveMesh = true;
  skids.setEnabled(false);
  const markPositions = new Float32Array(marks.positions);
  const markColors = new Float32Array(marks.colors);
  const markAge = new Float32Array(MARKS).fill(99);

  const streak = CreateBox("streak", { width: 0.015, height: 0.015, depth: 2.4 }, scene);
  const streakMaterial = unlit(scene, "streak");
  streakMaterial.alpha = 0.35;
  streak.material = streakMaterial;
  const streaks = new Float32Array(STREAKS * 16);
  streak.thinInstanceSetBuffer("matrix", streaks, 16, false);
  streak.alwaysSelectAsActiveMesh = true;
  streak.setEnabled(false);

  let nextPuff = 0;
  let nextMark = 0;
  let puffCount = PUFFS;
  let streaksOn = true;
  let since = 0;
  let travelled = 0;
  let last: ({ x: number; z: number } | undefined)[] = [];
  const hidden = Matrix.Scaling(0, 0, 0);
  const rear: [number, number][] = [
    [0.82, -1.2],
    [-0.82, -1.2],
  ];

  const clear = () => {
    for (const p of born) p.age = 9;
    markAge.fill(99);
    markColors.fill(0);
    skids.updateVerticesData(VertexBuffer.ColorKind, markColors);
    skids.setEnabled(false);
    smoke.setEnabled(false);
    streak.setEnabled(false);
    last = [];
  };

  function layMark(from: { x: number; z: number }, to: { x: number; z: number }) {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const length = Math.hypot(dx, dz);
    const sx = (-dz / length) * 0.13;
    const sz = (dx / length) * 0.13;
    const corners = [
      [from.x + sx, from.z + sz],
      [from.x - sx, from.z - sz],
      [to.x - sx, to.z - sz],
      [to.x + sx, to.z + sz],
    ] as const;
    // Each quad was built as two triangles: 0 1 2 and 0 2 3.
    [0, 1, 2, 0, 2, 3].forEach((corner, k) => {
      const [x, z] = corners[corner] as readonly [number, number];
      markPositions.set([x, 0.085, z], (nextMark * 6 + k) * 3);
    });
    markAge[nextMark] = 0;
    nextMark = (nextMark + 1) % MARKS;
  }

  return {
    set(options) {
      streaksOn = options.streaks;
      puffCount = Math.min(PUFFS, options.puffs);
    },
    clear,
    update(dt, pose, smoking, camera) {
      const { position, rotation, speedKmh } = pose;
      since += dt;
      const wheels = rear.map(([x, z]) => {
        const r = rotateVec(rotation, { x, y: 0, z });
        return { x: position.x + r.x, z: position.z + r.z };
      });
      wheels.forEach((w, i) => {
        const from = last[i];
        const moved = from ? Math.hypot(w.x - from.x, w.z - from.z) : 0;
        if (!smoking || moved > 5) last[i] = smoking ? w : undefined;
        else if (!from) last[i] = w;
        else if (moved > 0.6) {
          layMark(from, w);
          last[i] = w;
        }
      });
      if (smoking && since > 0.04) {
        since = 0;
        const w = wheels[nextPuff % 2] as { x: number; z: number };
        Object.assign(born[nextPuff % puffCount] as object, { age: 0, x: w.x, z: w.z });
        nextPuff++;
      }
      let smoky = false;
      born.forEach((p, i) => {
        p.age += dt;
        if (p.age > 0.9 || i >= puffCount) hidden.copyToArray(puffs, i * 16);
        else {
          smoky = true;
          const size = 0.5 + p.age * 2.4 * (1 - p.age * 0.4);
          Matrix.Compose(
            new Vector3(size, size * 0.8, size),
            Quaternion.Identity(),
            new Vector3(p.x, 0.25 + p.age * 1.1, p.z),
          ).copyToArray(puffs, i * 16);
        }
      });
      smoke.thinInstanceBufferUpdated("matrix");
      smoke.setEnabled(smoky);

      let fading = false;
      for (let i = 0; i < MARKS; i++) {
        const age = markAge[i] as number;
        if (age > 9) continue;
        markAge[i] = age + dt;
        const alpha = Math.max(0, Math.min(0.55, (8 - age) * 0.2));
        for (let k = 0; k < 6; k++) markColors[(i * 6 + k) * 4 + 3] = alpha;
        fading = true;
      }
      skids.setEnabled(fading);
      if (fading) {
        skids.updateVerticesData(VertexBuffer.PositionKind, markPositions);
        skids.updateVerticesData(VertexBuffer.ColorKind, markColors);
      }

      // Streaks rush past the edges of the view.
      travelled += (speedKmh / 3.6) * dt;
      const showing = streaksOn && speedKmh > STREAKS_FROM_KMH;
      streak.setEnabled(showing);
      if (!showing) return;
      const forward = camera.getDirection(Vector3.Forward(scene.useRightHandedSystem));
      const right = Vector3.Cross(forward, Vector3.Up()).normalize();
      const up = Vector3.Cross(right, forward);
      const turn = Quaternion.FromLookDirectionRH(forward, Vector3.Up());
      for (let i = 0; i < STREAKS; i++) {
        const angle = i * 2.399;
        const radius = 2.6 + ((i * 7) % 5) * 0.45;
        const ahead = 14 - ((travelled * 0.8 + i * 5.3) % 13);
        const at = camera.position
          .add(forward.scale(ahead))
          .add(right.scale(Math.cos(angle) * radius * 1.5))
          .add(up.scale(Math.sin(angle) * radius * 0.7));
        Matrix.Compose(Vector3.One(), turn, at).copyToArray(streaks, i * 16);
      }
      streak.thinInstanceBufferUpdated("matrix");
    },
  };
}
