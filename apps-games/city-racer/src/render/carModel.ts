import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import "@babylonjs/core/Meshes/thinInstanceMesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import {
  bodySection,
  CHROME,
  DARK,
  GLASS,
  gloss,
  HEAD,
  matte,
  PAINT,
  REVERSE,
  type Shape,
  shell,
  TAIL,
} from "./carShapes";
import { cityMaterial } from "./cityPlugin";
import { pool } from "./furniture";
import { Builder, type P3 } from "./geometry";
import { glow } from "./materials";
import { rgb } from "./palette";
import { block, end, type Finish, sides } from "./skin";
import { wheel } from "./wheels";

/** How far the road is below the chassis centre, where the physics car stands. */
export const RIDE = 0.87;
export const PAINT_RED = rgb("#D9221A");
const TAIL_CORE = rgb("#FF8060");

/** A low rounded coupe: long roof down to a small lip, full rear hips, round arches, short nose. */
const COUPE: Shape = {
  body: [
    [-2.18, 0.8, 0.52, 0.9, 0.95],
    [-2.02, 0.9, 0.42, 1.0, 1.05],
    [-1.2, 0.98, 0.36, 1.01, 1.06],
    [-0.4, 0.92, 0.31, 0.93, 1.01],
    [0.5, 0.9, 0.31, 0.89, 0.96],
    [1.3, 0.95, 0.36, 0.9, 0.91],
    [1.9, 0.85, 0.34, 0.75, 0.78],
    [2.17, 0.62, 0.44, 0.63, 0.65],
  ],
  cabin: [
    [-1.76, 1.05, 0.54],
    [-1.0, 1.28, 0.65],
    [-0.35, 1.37, 0.66],
    [0.15, 1.365, 0.66],
    [0.65, 1.2, 0.69],
    [1.08, 0.93, 0.72],
  ],
  roof: [-0.85, 0.25],
  pillars: [-0.6],
  arches: [
    [1.3, 0.43, 0.82],
    [-1.2, 0.43, 0.82],
  ],
};

/** A thin dark line across the body, for the shut lines of doors, bonnet and boot. */
function seam(b: Builder, z: number, from: number, to: number): void {
  const lift = (p: P3): P3 => [p[0] * 1.004, p[1] + 0.005, p[2]];
  const a = bodySection(COUPE, z - 0.008).map(lift);
  const c = bodySection(COUPE, z + 0.008).map(lift);
  const middle = (a.length - 1) / 2;
  for (let j = 0; j + 1 < a.length; j++) {
    const edge = Math.min(j, a.length - 2 - j);
    if (edge < from || edge >= to) continue;
    const side = j < middle ? 1 : -1;
    b.face(
      a[j] as P3,
      a[j + 1] as P3,
      c[j + 1] as P3,
      c[j] as P3,
      DARK[0],
      [side * (edge < 5 ? 1 : 0), edge < 5 ? 0 : 1, 0],
      DARK[1],
    );
  }
}

/** A round lamp or pipe end on the back. */
function disc(
  b: Builder,
  x: number,
  y: number,
  z: number,
  radius: number,
  [color, id]: Finish,
): void {
  const rim = (i: number): P3 => [
    x + Math.cos((i * Math.PI) / 6) * radius,
    y + Math.sin((i * Math.PI) / 6) * radius,
    z,
  ];
  for (let i = 0; i < 12; i++)
    b.tri([x, y, z], rim(i + 1), rim(i), color, undefined, undefined, id);
}

function body(): Builder {
  const b = new Builder();
  const cream = gloss(rgb("#D8CBB0"));
  shell(b, COUPE, 45, {
    paint: (_, edge) => (edge === 7 ? cream : PAINT),
    top: (_, edge) => (edge >= 4 ? cream : PAINT),
  });
  for (const z of [0.78, -0.72]) seam(b, z, 1, 5);
  seam(b, -1.78, 5, 8);
  seam(b, 1.28, 5, 8);
  // Side skirts, mirrors and door handles.
  for (const s of [-1, 1]) {
    block(b, s * 0.9, 0.34, 0.05, 0.05, 0.05, 0.78, DARK);
    block(b, s * 0.91, 1.02, 0.72, 0.08, 0.045, 0.06, PAINT);
    block(b, s * 0.86, 0.98, 0.76, 0.04, 0.025, 0.04, DARK);
    block(b, s * 0.93, 0.8, -0.38, 0.012, 0.018, 0.09, CHROME);
  }
  // A small fixed lip on the tail.
  block(b, 0, 1.065, -2.04, 0.84, 0.022, 0.1, PAINT);
  // The rear: a dark panel, a full-width red bar above two round lamps each side.
  end(b, -2.184, -1, -0.78, 0.78, 0.62, 0.92, DARK);
  end(b, -2.19, -1, -0.76, 0.76, 0.865, 0.9, TAIL);
  for (const x of [-0.62, -0.38, 0.38, 0.62]) {
    disc(b, x, 0.74, -2.19, 0.1, CHROME);
    disc(b, x, 0.74, -2.194, 0.078, TAIL);
    disc(b, x, 0.74, -2.196, 0.028, [TAIL_CORE, TAIL[1]]);
  }
  for (const s of [-1, 1]) end(b, -2.19, -1, s * 0.08, s * 0.2, 0.69, 0.75, REVERSE);
  end(b, -2.192, -1, -0.16, 0.16, 0.76, 0.84, matte(rgb("#8E8A84")));
  // Diffuser with five fins, and twin round pipes.
  block(b, 0, 0.5, -2.08, 0.76, 0.09, 0.07, DARK);
  for (let i = -2; i <= 2; i++)
    block(b, i * 0.2, 0.47, -2.12, 0.012, 0.035, 0.08, matte(rgb("#2A2830")));
  for (const s of [-1, 1]) {
    disc(b, s * 0.55, 0.52, -2.156, 0.075, CHROME);
    disc(b, s * 0.55, 0.52, -2.16, 0.05, DARK);
  }
  // Nose: white lamps and a grille.
  for (const s of [-1, 1]) end(b, 2.178, 1, s * 0.28, s * 0.54, 0.55, 0.62, HEAD);
  end(b, 2.178, 1, -0.24, 0.24, 0.45, 0.55, DARK);
  block(b, 0, 0.38, 2.08, 0.62, 0.03, 0.1, DARK);
  sides(b, 0.5, -0.1, 0.5, 0.94, 0.95, GLASS);
  return b;
}

function caliper(): Builder {
  const b = new Builder();
  block(b, 0.06, 0.02, -0.16, 0.02, 0.12, 0.06, [rgb("#E0352A"), 0.9]);
  return b;
}

export interface CarMeshes {
  body: Mesh;
  wheels: Mesh;
  /** The smooth rim shown instead at speed. */
  blurred: Mesh;
  calipers: Mesh;
  /** Red light thrown on the road under braking. */
  brakeGlow: Mesh;
}

export function buildCar(scene: Scene): CarMeshes {
  const material = cityMaterial(scene, "paint", "paint");
  const paint = new Float32Array([...PAINT_RED, 0]);
  const make = (name: string, b: Builder, count: number) => {
    const mesh = b.mesh(name, scene, material);
    mesh.thinInstanceSetBuffer("matrix", new Float32Array(count * 16), 16, false);
    const data = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) data.set(paint, i * 4);
    mesh.thinInstanceSetBuffer("cityPaint", data, 4, false);
    mesh.alwaysSelectAsActiveMesh = true;
    return mesh;
  };
  const tyre = (spokes: number) => {
    const b = new Builder();
    wheel(b, [0, 0, 0], 0.35, 0.29, 24, 1, spokes);
    return b;
  };
  const red = new Builder();
  pool(red, 0, 0.03, -2.15, 1.25, [1, 0.08, 0.04], 0.2, 0.85);
  const brakeGlow = red.mesh("brake-glow", scene, glow(scene, "brake-glow"));
  brakeGlow.hasVertexAlpha = true;
  brakeGlow.setEnabled(false);
  return {
    body: make("car-body", body(), 1),
    wheels: make("car-wheels", tyre(5), 4),
    blurred: make("car-blur", tyre(0), 4),
    calipers: make("car-calipers", caliper(), 4),
    brakeGlow,
  };
}
