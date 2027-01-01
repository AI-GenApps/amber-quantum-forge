import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import "@babylonjs/core/Meshes/thinInstanceMesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { CarPose } from "@city-drive/app/src/game/interpolate";
import { RIVALS, type RivalId, TRAFFIC_KINDS, type TrafficState } from "@city-racer/core";
import { RIDE } from "./carModel";
import { yawOf } from "./carView";
import { cityMaterial, lookOf } from "./cityPlugin";
import { sparksOf } from "./effects";
import { Builder } from "./geometry";
import type { Rgb } from "./palette";
import { patchesOf } from "./patches";
import {
  type Model,
  RIVAL_PAINT,
  rivalModels,
  TRAFFIC_PAINT,
  trafficModels,
} from "./vehicleModels";
import { wheel } from "./wheels";

export interface RivalFrame {
  id: RivalId;
  pose: CarPose;
  braking: boolean;
  ghost: boolean;
  /** The road there is in building shade. */
  shaded: boolean;
}

/** Everything that drives besides the player's own car. */
export interface VehiclesView {
  /** Before each render. Empty lists hide everything, as in a time trial. */
  update(rivals: readonly RivalFrame[], traffic: readonly TrafficState[]): void;
  /** A burst of sparks where two vehicles, or a vehicle and a wall, touched. `speed` is m/s. */
  sparks(x: number, z: number, speed: number): void;
}

/** Further than this from the eye the plain model is drawn: nearer on Low. */
const FAR = 45;
const FAR_LOW = 25;
const TRAFFIC_SLOTS = 12;
const WHEELS = 100;

/** One instanced mesh and the instances gathered for it this frame. */
function batch(mesh: Mesh, capacity: number) {
  const matrices = new Float32Array(capacity * 16);
  const paint = new Float32Array(capacity * 4);
  mesh.thinInstanceSetBuffer("matrix", matrices, 16, false);
  mesh.thinInstanceSetBuffer("cityPaint", paint, 4, false);
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.setEnabled(false);
  let count = 0;
  return {
    add(matrix: Matrix, color: Rgb, state: number) {
      if (count >= capacity) return;
      matrix.copyToArray(matrices, count * 16);
      paint.set([color[0], color[1], color[2], state], count * 4);
      count++;
    },
    commit() {
      mesh.thinInstanceCount = count;
      mesh.setEnabled(count > 0);
      if (count > 0) {
        mesh.thinInstanceBufferUpdated("matrix");
        mesh.thinInstanceBufferUpdated("cityPaint");
      }
      count = 0;
    },
  };
}

export function buildVehicles(scene: Scene): VehiclesView {
  const material = cityMaterial(scene, "vehicle", "paint");
  const batches = (name: string, model: Model, capacity: number) => ({
    model,
    near: batch(model.near.mesh(`${name}-near`, scene, material), capacity),
    far: batch(model.far.mesh(`${name}-far`, scene, material), capacity),
  });
  const rivalShapes = rivalModels();
  const trafficShapes = trafficModels();
  const rivalSets = Object.fromEntries(
    RIVALS.map((id) => [id, batches(`rival-${id}`, rivalShapes[id], 1)]),
  ) as Record<RivalId, ReturnType<typeof batches>>;
  const trafficSets = Object.fromEntries(
    TRAFFIC_KINDS.map((k) => [k, batches(`traffic-${k}`, trafficShapes[k], TRAFFIC_SLOTS)]),
  );
  const tyre = new Builder();
  wheel(tyre, [0, 0, 0], 0.35, 0.28, 10, 1);
  const wheels = batch(tyre.mesh("rival-wheels", scene, material), WHEELS);
  const patches = patchesOf(scene);
  const travelled = new Array<number>(TRAFFIC_SLOTS).fill(0);
  const seen = Array.from({ length: TRAFFIC_SLOTS }, () => ({ x: 0, z: 0 }));
  let shown = 0;

  const eye = () => scene.activeCamera?.position ?? Vector3.ZeroReadOnly;
  const one = Vector3.One();

  return {
    update(rivals, traffic) {
      const from = eye();
      const view = scene.fogEnd;
      const detailed = lookOf(scene).level === 0 ? FAR_LOW : FAR;
      const lit = Math.floor(performance.now() / 350) % 2 === 0;
      let slot = 1;

      for (const rival of rivals) {
        const set = rivalSets[rival.id];
        const { position: p, rotation: q, wheels: turning } = rival.pose;
        const distance = Math.hypot(p.x - from.x, p.z - from.z);
        if (distance > view) continue;
        const rotation = new Quaternion(q.x, q.y, q.z, q.w);
        const body = Matrix.Compose(one, rotation, new Vector3(p.x, p.y, p.z));
        const reversing = !rival.braking && rival.pose.speedKmh < -2;
        const state = (rival.braking ? 1 : 0) + (rival.ghost ? 4 : 0) + (reversing ? 8 : 0);
        const color = RIVAL_PAINT[rival.id];
        const near = distance < detailed;
        // Models stand on the road; the pose is the chassis centre.
        (near ? set.near : set.far).add(
          Matrix.Translation(0, -RIDE, 0).multiply(body),
          color,
          state,
        );
        if (near)
          set.model.wheels.forEach((w, i) => {
            const turn = turning[i];
            const left = w.x < 0;
            const size = w.radius / 0.35;
            const local = Matrix.Compose(
              new Vector3(size, size, size),
              Quaternion.RotationYawPitchRoll(
                (turn?.steering ?? 0) + (left ? Math.PI : 0),
                (turn?.rotation ?? 0) * (left ? -1 : 1),
                0,
              ),
              new Vector3(w.x * 1.02, w.radius - RIDE, w.z),
            );
            wheels.add(local.multiply(body), color, state);
          });
        if (!rival.ghost) patches.set(slot++, p.x, p.z, yawOf(q), 2.35, 4.9);
      }

      traffic.forEach((car, i) => {
        const kind = trafficSets[car.kind];
        const last = seen[i];
        if (!kind || !last) return;
        const moved = Math.hypot(car.x - last.x, car.z - last.z);
        // A jump is a new race, not wheels turning.
        if (moved < 5) travelled[i] = (travelled[i] as number) + moved;
        last.x = car.x;
        last.z = car.z;
        const distance = Math.hypot(car.x - from.x, car.z - from.z);
        if (distance > view) return;
        const { model } = kind;
        const yaw = Math.atan2(car.fx, car.fz);
        const body = Matrix.Compose(
          one,
          Quaternion.RotationAxis(Vector3.UpReadOnly, yaw),
          new Vector3(car.x, 0, car.z),
        );
        const paints = TRAFFIC_PAINT[car.kind];
        const color = paints[car.paint % paints.length] as Rgb;
        const state = (car.braking ? 1 : 0) + (car.hazard && lit ? 2 : 0);
        const near = distance < detailed;
        (near ? kind.near : kind.far).add(body, color, state);
        if (near)
          for (const w of model.wheels) {
            const left = w.x < 0;
            const size = w.radius / 0.35;
            const spin = (travelled[i] as number) / w.radius;
            const local = Matrix.Compose(
              new Vector3(size, size, size),
              Quaternion.RotationYawPitchRoll(left ? Math.PI : 0, left ? -spin : spin, 0),
              new Vector3(w.x, w.radius, w.z),
            );
            wheels.add(local.multiply(body), color, 0);
          }
        patches.set(slot++, car.x, car.z, yaw, model.width * 1.2, model.length * 1.12);
      });

      for (const id of RIVALS) {
        rivalSets[id].near.commit();
        rivalSets[id].far.commit();
      }
      for (const set of Object.values(trafficSets)) {
        set.near.commit();
        set.far.commit();
      }
      wheels.commit();
      for (let i = slot; i < shown; i++) patches.set(i, 0, 0, 0, 0, 0);
      shown = slot;
      patches.commit();
    },
    sparks(x, z, speed) {
      sparksOf(scene)?.(x, z, speed);
    },
  };
}
