import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { Builder, type P3 } from "./geometry";
import { unlit } from "./materials";
import { random } from "./noise";
import { COLOR, mix, type Rgb, rgb } from "./palette";

const RADIUS = 1700;
const TONE = rgb("#5E466C");

/** Silhouettes of the far shores in three haze tones, lit windows, and a statue in the harbour. */
export function buildSkyline(scene: Scene): Mesh {
  const b = new Builder();
  const next = random(11);
  const up: P3 = [0, 1, 0];
  for (const [radius, haze, steps, tallest, windows] of [
    [RADIUS + 130, 0.74, 90, 130, 0],
    [RADIUS + 60, 0.6, 120, 95, 1],
    [RADIUS, 0.44, 170, 52, 2],
  ] as const) {
    const tone = mix(TONE, COLOR.fog, haze);
    const light: Rgb = mix(rgb("#FFE0A0"), tone, 0.25);
    for (let i = 0; i < steps; i++) {
      const a0 = (i / steps) * Math.PI * 2;
      const a1 = ((i + 0.6 + next() * 0.4) / steps) * Math.PI * 2;
      const height = 10 + next() ** 3 * tallest;
      const point = (a: number, y: number, r: number = radius): P3 => [
        Math.cos(a) * r,
        y,
        Math.sin(a) * r,
      ];
      const inward: P3 = [-Math.cos(a0), 0, -Math.sin(a0)];
      const block = (from: number, to: number, y0: number, y1: number) =>
        b.face(point(from, y0), point(to, y0), point(to, y1), point(from, y1), tone, inward);
      block(a0, a1, -2, height);
      // A stepped top on the taller ones.
      if (height > tallest * 0.3) {
        const third = (a1 - a0) / 5;
        block(a0 + third, a1 - third, height, height * (1.08 + next() * 0.14));
      }
      for (let w = 0; w < windows * 3; w++) {
        const a = a0 + (a1 - a0) * (0.1 + next() * 0.75);
        const y = 4 + next() * (height - 8);
        const wide = 2.4 / radius;
        if (y < 3 || next() < 0.4) continue;
        const r = radius - 1;
        b.face(
          point(a, y, r),
          point(a + wide, y, r),
          point(a + wide, y + 2, r),
          point(a, y + 2, r),
          light,
          inward,
        );
      }
    }
  }
  b.face([0, -40, 0], [1, -40, 0], [1, -40, 1], [0, -40, 1], TONE, up);

  const length = Math.hypot(-2890, 1950);
  const x = (-2890 / length) * 1600;
  const z = (1950 / length) * 1600;
  const ink = mix(rgb("#3F4E63"), COLOR.fog, 0.25);
  // Facing the city: across runs along (0.56, 0.83).
  b.box(x, 8, z, 5, 8, 16, ink, 0.56, 0.83);
  b.box(x, 24, z, 5, 10, 7, ink, 0.56, 0.83);
  b.box(x, 46, z, 3, 13, 4, ink, 0.56, 0.83);
  b.box(x, 62, z, 2.5, 3, 2.5, ink, 0.56, 0.83);
  b.box(x + 2.2, 64, z + 3.3, 1, 11, 1, ink, 0.56, 0.83);
  b.box(x + 2.2, 77, z + 3.3, 2, 2, 2, COLOR.glitter, 0.56, 0.83);

  const material = unlit(scene, "skyline");
  material.fogEnabled = false;
  material.backFaceCulling = false;
  const mesh = b.mesh("skyline", scene, material);
  mesh.freezeWorldMatrix();
  return mesh;
}
