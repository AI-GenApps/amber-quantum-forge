import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import "@babylonjs/core/Meshes/thinInstanceMesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { Builder, type P3 } from "./geometry";
import { unlit } from "./materials";

/** The player, three rivals and ten traffic vehicles, with room to spare. */
const SLOTS = 20;

export interface Patches {
  mesh: Mesh;
  /** The soft dark under a vehicle. A length of 0 hides the slot. */
  set(slot: number, x: number, z: number, yaw: number, width: number, length: number): void;
  commit(): void;
}

const made = new WeakMap<Scene, Patches>();

function build(scene: Scene): Patches {
  const b = new Builder();
  // A rounded rectangle: dark to 60% of the way out, then fading to nothing.
  const edge = (i: number, k: number): P3 => {
    const a = (i / 20) * Math.PI * 2;
    const round = (v: number) => Math.sign(v) * Math.abs(v) ** 0.5;
    return [round(Math.cos(a)) * 0.5 * k, 0, -round(Math.sin(a)) * 0.5 * k];
  };
  const alpha = (first: number, values: readonly number[]) =>
    values.forEach((v, n) => {
      b.colors[(first + n) * 4 + 3] = v;
    });
  for (let i = 0; i < 20; i++) {
    let first = b.positions.length / 3;
    b.tri([0, 0, 0], edge(i, 0.72), edge(i + 1, 0.72), [0, 0, 0]);
    alpha(first, [0.62, 0.52, 0.52]);
    first = b.positions.length / 3;
    b.tri(edge(i, 0.72), edge(i, 1.15), edge(i + 1, 1.15), [0, 0, 0]);
    alpha(first, [0.52, 0, 0]);
    first = b.positions.length / 3;
    b.tri(edge(i, 0.72), edge(i + 1, 1.15), edge(i + 1, 0.72), [0, 0, 0]);
    alpha(first, [0.52, 0, 0.52]);
  }
  const material = unlit(scene, "patch");
  material.zOffset = -10;
  material.disableDepthWrite = true;
  material.backFaceCulling = false;
  const mesh = b.mesh("contact-patches", scene, material);
  mesh.hasVertexAlpha = true;
  const matrices = new Float32Array(SLOTS * 16);
  mesh.thinInstanceSetBuffer("matrix", matrices, 16, false);
  mesh.alwaysSelectAsActiveMesh = true;
  let changed = true;
  return {
    mesh,
    set(slot, x, z, yaw, width, length) {
      Matrix.Compose(
        new Vector3(length ? width : 0, 1, length),
        Quaternion.RotationAxis(Vector3.UpReadOnly, yaw),
        new Vector3(x, 0.06, z),
      ).copyToArray(matrices, slot * 16);
      changed = true;
    },
    commit() {
      if (!changed) return;
      changed = false;
      mesh.thinInstanceBufferUpdated("matrix");
    },
  };
}

export function patchesOf(scene: Scene): Patches {
  let patches = made.get(scene);
  if (!patches) {
    patches = build(scene);
    made.set(scene, patches);
  }
  return patches;
}
