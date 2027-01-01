import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder.js";
import "@babylonjs/core/Meshes/thinInstanceMesh.js";
import type { Camera } from "@babylonjs/core/Cameras/camera.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { CarPose } from "@city-drive/app/src/game/interpolate";
import { rotateVec } from "@city-drive/core";
import { Builder } from "./geometry";
import { glow, unlit } from "./materials";
import { rgb } from "./palette";

const PUFFS = 48;
const MARKS = 360;
const STREAKS = 22;
const STREAKS_FROM_KMH = 150;
const SPARKS = 24;
/** Sparks come from a knock harder than this, m/s. */
const SPARK_SPEED = 4;

const emitters = new WeakMap<Scene, (x: number, z: number, speed: number) => void>();

/** Where knocks between vehicles are shown. */
export const sparksOf = (scene: Scene) => emitters.get(scene);

export interface Effects {
  /** `smoking` while the car slides; `others` are the rivals, in their fixed order. */
  update(
    dt: number,
    pose: CarPose,
    smoking: boolean,
    camera: Camera,
    others?: readonly { pose: CarPose; smoking: boolean }[],
  ): void;
  /** Streaks off (reduced motion, Low) and how many puffs to use. */
  set(options: { streaks: boolean; puffs: number }): void;
  clear(): void;
}

/** Tyre smoke, fading skid marks and thin air streaks at speed. */
export function buildEffects(scene: Scene, rush: (amount: number) => void = () => {}): Effects {
  // A soft disc, turned to the eye: dense in the middle and gone at the rim.
  const disc = new Builder();
  for (let i = 0; i < 12; i++) {
    const rim = (k: number): [number, number, number] => [
      Math.cos((k * Math.PI) / 6) * 0.62,
      Math.sin((k * Math.PI) / 6) * 0.62,
      0,
    ];
    const first = disc.positions.length / 3;
    disc.tri([0, 0, 0], rim(i + 1), rim(i), [0.9, 0.82, 0.82], undefined, undefined, 0);
    disc.colors[first * 4 + 3] = 0.42;
  }
  const smokeMaterial = unlit(scene, "smoke");
  smokeMaterial.disableDepthWrite = true;
  smokeMaterial.backFaceCulling = false;
  const smoke = disc.mesh("smoke", scene, smokeMaterial);
  smoke.hasVertexAlpha = true;

  const spark = CreateBox("spark", { width: 0.035, height: 0.035, depth: 0.5 }, scene);
  const sparkMaterial = glow(scene, "spark");
  sparkMaterial.emissiveColor.set(1, 0.62, 0.22);
  spark.material = sparkMaterial;
  const sparkData = new Float32Array(SPARKS * 16);
  spark.thinInstanceSetBuffer("matrix", sparkData, 16, false);
  spark.alwaysSelectAsActiveMesh = true;
  spark.setEnabled(false);
  const flying = Array.from({ length: SPARKS }, () => ({
    age: 9,
    at: new Vector3(),
    v: new Vector3(),
  }));
  let nextSpark = 0;
  emitters.set(scene, (x, z, speed) => {
    if (speed < SPARK_SPEED) return;
    for (let i = 0; i < 12; i++) {
      const s = flying[nextSpark++ % SPARKS] as (typeof flying)[number];
      const angle = i * 2.399 + nextSpark;
      const push = 2 + ((i * 7) % 5);
      s.age = 0;
      s.at.set(x, 0.6, z);
      s.v.set(Math.cos(angle) * push, 1.5 + (i % 4), Math.sin(angle) * push);
    }
  });
  const puffs = new Float32Array(PUFFS * 16);
  const born = Array.from({ length: PUFFS }, () => ({ age: 9, x: 0, z: 0 }));
  smoke.thinInstanceSetBuffer("matrix", puffs, 16, false);
  smoke.alwaysSelectAsActiveMesh = true;
  smoke.setEnabled(false);

  const marks = new Builder();
  // Unseen until a mark is laid over them; given a size, or the builder would leave them out.
  for (let i = 0; i < MARKS; i++)
    marks.quad([0, 0, 0], [1, 0, 0], [1, 0, -1], [0, 0, -1], rgb("#15121C"), 0);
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
  let travelled = 0;
  /** Per car: where each rear wheel's mark got to, and the time since its last puff. */
  let cars: { last: ({ x: number; z: number } | undefined)[]; since: number; puff: number }[] = [];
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
    for (const s of flying) s.age = 9;
    spark.setEnabled(false);
    cars = [];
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
      markPositions.set([x, 0.02, z], (nextMark * 6 + k) * 3);
    });
    markAge[nextMark] = 0;
    nextMark = (nextMark + 1) % MARKS;
  }

  function slide(car: number, dt: number, { position, rotation }: CarPose, smoking: boolean) {
    cars[car] ??= { last: [], since: 0, puff: 0 };
    const trail = cars[car] as (typeof cars)[number];
    trail.since += dt;
    const wheels = rear.map(([x, z]) => {
      const r = rotateVec(rotation, { x, y: 0, z });
      return { x: position.x + r.x, z: position.z + r.z };
    });
    wheels.forEach((w, i) => {
      const from = trail.last[i];
      const moved = from ? Math.hypot(w.x - from.x, w.z - from.z) : 0;
      if (!smoking || moved > 5) trail.last[i] = smoking ? w : undefined;
      else if (!from) trail.last[i] = w;
      else if (moved > 0.6) {
        layMark(from, w);
        trail.last[i] = w;
      }
    });
    if (smoking && trail.since > 0.04) {
      trail.since = 0;
      const w = wheels[trail.puff++ % 2] as { x: number; z: number };
      Object.assign(born[nextPuff++ % puffCount] as object, { age: 0, x: w.x, z: w.z });
    }
  }

  return {
    set(options) {
      streaksOn = options.streaks;
      puffCount = Math.min(PUFFS, options.puffs);
    },
    clear,
    update(dt, pose, smoking, camera, others = []) {
      const { speedKmh } = pose;
      slide(0, dt, pose, smoking);
      others.forEach((other, i) => {
        slide(i + 1, dt, other.pose, other.smoking);
      });
      let smoky = false;
      born.forEach((p, i) => {
        p.age += dt;
        if (p.age > 0.9 || i >= puffCount) hidden.copyToArray(puffs, i * 16);
        else {
          smoky = true;
          const size = (0.6 + p.age * 2.6 * (1 - p.age * 0.4)) * (1 - p.age * 0.35);
          Matrix.Compose(
            new Vector3(size, size * 0.8, size),
            camera.absoluteRotation,
            new Vector3(p.x, 0.25 + p.age * 1.1, p.z),
          ).copyToArray(puffs, i * 16);
        }
      });
      smoke.thinInstanceBufferUpdated("matrix");
      smoke.setEnabled(smoky);

      let sparking = false;
      flying.forEach((s, i) => {
        s.age += dt;
        if (s.age > 0.35) {
          hidden.copyToArray(sparkData, i * 16);
          return;
        }
        sparking = true;
        s.v.y -= 12 * dt;
        s.at.addInPlace(s.v.scale(dt));
        Matrix.Compose(
          Vector3.One(),
          Quaternion.FromLookDirectionRH(s.v.normalizeToNew(), Vector3.Up()),
          s.at,
        ).copyToArray(sparkData, i * 16);
      });
      spark.thinInstanceBufferUpdated("matrix");
      spark.setEnabled(sparking);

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
      rush(streaksOn ? Math.max(0, Math.min(1, (speedKmh - 160) / 60)) : 0);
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
