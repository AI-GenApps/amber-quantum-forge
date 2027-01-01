import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { rightOf, type Track } from "@city-racer/core";
import { Builder } from "./geometry";
import { unlit } from "./materials";
import { COLOR } from "./palette";

export interface Gates {
  /** The chequer on the road at the line, and the light gate standing at the next checkpoint. */
  meshes: Mesh[];
  /** Move the light gate to a checkpoint, by its place in the circuit's list. */
  show(next: number): void;
}

export function buildGates(scene: Scene, track: Track): Gates {
  const across = (index: number) => {
    const p = track.point(index);
    const d = track.direction(index);
    const r = rightOf(d.x, d.z);
    const right = track.wallPoint(index, 1);
    const left = track.wallPoint(index, -1);
    return { p, d, r, right, left };
  };

  const line = new Builder();
  const { d, r, right, left } = across(track.circuit.checkpoints[0] ?? 0);
  const width = Math.hypot(right.x - left.x, right.z - left.z);
  const columns = Math.floor(width);
  for (let i = 0; i < columns; i++) {
    for (let j = 0; j < 2; j++) {
      const at = (u: number, v: number): [number, number, number] => [
        left.x + r.x * ((width * u) / columns) + d.x * (v - 1),
        0.09,
        left.z + r.z * ((width * u) / columns) + d.z * (v - 1),
      ];
      const color = (i + j) % 2 === 0 ? COLOR.cream : COLOR.ink;
      line.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), color);
    }
  }
  const chequer = unlit(scene, "chequer");
  chequer.zOffset = -4;
  const startLine = line.mesh("start-line", scene, chequer);

  const material = unlit(scene, "gate");
  material.alpha = 0.6;
  material.backFaceCulling = false;
  const gates = track.circuit.checkpoints.map((index, n) => {
    const b = new Builder();
    const here = across(index);
    const color = n === 0 ? COLOR.barrierHot : COLOR.good;
    for (const post of [here.left, here.right])
      b.box(post.x, 4.5, post.z, 0.18, 4.5, 0.18, color, here.d.x, here.d.z);
    b.box(
      (here.left.x + here.right.x) / 2,
      8.6,
      (here.left.z + here.right.z) / 2,
      Math.hypot(here.right.x - here.left.x, here.right.z - here.left.z) / 2,
      0.35,
      0.12,
      color,
      here.d.x,
      here.d.z,
    );
    const mesh = b.mesh(`gate-${n}`, scene, material);
    mesh.setEnabled(false);
    return mesh;
  });

  return {
    meshes: [startLine, ...gates],
    show(next) {
      gates.forEach((gate, n) => {
        gate.setEnabled(n === next);
      });
    },
  };
}
