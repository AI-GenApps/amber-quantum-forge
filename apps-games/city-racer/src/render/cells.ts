import type { Material } from "@babylonjs/core/Materials/material.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { Builder } from "./geometry";

const CELL = 200;

export type Cells = Map<string, Builder>;

export function cellBuilder(cells: Cells, x: number, z: number): Builder {
  const key = `${Math.floor(x / CELL)}_${Math.floor(z / CELL)}`;
  let builder = cells.get(key);
  if (!builder) {
    builder = new Builder();
    cells.set(key, builder);
  }
  return builder;
}

export function cellMeshes(name: string, scene: Scene, cells: Cells, material: Material): Mesh[] {
  return [...cells].map(([key, builder]) => {
    const mesh = builder.mesh(`${name}-${key}`, scene, material);
    mesh.freezeWorldMatrix();
    return mesh;
  });
}
