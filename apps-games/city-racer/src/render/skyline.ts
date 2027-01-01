import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { Builder } from "./geometry";
import { unlit } from "./materials";
import { COLOR, mix, rgb } from "./palette";

const RADIUS = 1700;
const NEAR_HAZE = mix(rgb("#6A4E6E"), COLOR.fog, 0.45);
const FAR_HAZE = mix(rgb("#6A4E6E"), COLOR.fog, 0.68);

/** Flat silhouettes of the far shores, in two haze tones, and a small statue in the harbour. */
export function buildSkyline(scene: Scene): Mesh {
  const b = new Builder();
  let seed = 11;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (const [radius, tone, steps, tallest] of [
    [RADIUS + 60, FAR_HAZE, 110, 110],
    [RADIUS, NEAR_HAZE, 170, 55],
  ] as const) {
    for (let i = 0; i < steps; i++) {
      const a0 = (i / steps) * Math.PI * 2;
      const a1 = ((i + 0.5 + random() * 0.5) / steps) * Math.PI * 2;
      const height = 8 + random() ** 3 * tallest;
      b.wall(
        Math.cos(a1) * radius,
        Math.sin(a1) * radius,
        Math.cos(a0) * radius,
        Math.sin(a0) * radius,
        -2,
        height,
        tone,
      );
    }
  }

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
