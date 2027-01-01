import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import "@babylonjs/core/Meshes/thinInstanceMesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { CM } from "@city-racer/core/map";
import { Builder, type P3 } from "./geometry";
import { lit } from "./materials";
import { COLOR, type Rgb } from "./palette";

/** A six-sided faceted ball. */
function crown(b: Builder, y: number, radius: number, color: Rgb): void {
  const ring = (i: number): P3 => [
    Math.cos((i * Math.PI) / 3) * radius,
    y,
    Math.sin((i * Math.PI) / 3) * radius,
  ];
  for (let i = 0; i < 6; i++) {
    b.tri(ring(i), [0, y + radius, 0], ring(i + 1), color);
    b.tri(ring(i), ring(i + 1), [0, y - radius * 0.8, 0], color);
  }
}

/** Places thin instances: x, y, z, scale, and a turn about y. */
export function scatter(mesh: Mesh, places: readonly (readonly number[])[]): void {
  if (places.length === 0) {
    mesh.setEnabled(false);
    return;
  }
  const data = new Float32Array(places.length * 16);
  places.forEach(([x = 0, y = 0, z = 0, size = 1, turn = 0], i) => {
    Matrix.Compose(
      new Vector3(size, size, size),
      Quaternion.RotationAxis(Vector3.UpReadOnly, turn),
      new Vector3(x, y, z),
    ).copyToArray(data, i * 16);
  });
  mesh.thinInstanceSetBuffer("matrix", data, 16, true);
}

/** Three crown colours, each one instanced mesh. */
export function buildTrees(scene: Scene, trees: readonly number[]): Mesh[] {
  const material = lit(scene, "tree");
  return COLOR.crowns.map((color, kind) => {
    const b = new Builder();
    b.box(0, 1.5, 0, 0.18, 1.5, 0.18, COLOR.trunk);
    crown(b, 3.9, 1.9, color);
    crown(b, 5.6, 1.3, color);
    const mesh = b.mesh(`trees-${kind}`, scene, material);
    const places: number[][] = [];
    for (let i = 0; i + 2 < trees.length; i += 3) {
      if ((i / 3) % COLOR.crowns.length !== kind) continue;
      const x = (trees[i] as number) * CM;
      const z = (trees[i + 1] as number) * CM;
      places.push([x, 0, z, (trees[i + 2] as number) / 100, i]);
    }
    scatter(mesh, places);
    return mesh;
  });
}
