import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { Builder, type P3 } from "./geometry";
import { lit, unlit } from "./materials";
import { COLOR, type Rgb, rgb, shaded } from "./palette";

/** Side view, z forward and y up from the chassis centre, going round the outline. */
type Profile = readonly (readonly [number, number, number])[];

/**
 * A profile of [z, bottom, top] stations pulled across the car. `half` gives the half width at each
 * station, so the nose and tail can narrow.
 */
function loft(b: Builder, stations: Profile, half: readonly number[], color: Rgb, roof = color) {
  for (let i = 0; i + 1 < stations.length; i++) {
    const [z0, low0, high0] = stations[i] as [number, number, number];
    const [z1, low1, high1] = stations[i + 1] as [number, number, number];
    const w0 = half[i] as number;
    const w1 = half[i + 1] as number;
    // The stations run from tail to nose.
    b.quad([w0, high0, z0], [-w0, high0, z0], [-w1, high1, z1], [w1, high1, z1], roof);
    b.quad([-w0, low0, z0], [w0, low0, z0], [w1, low1, z1], [-w1, low1, z1], shaded(color, 0.5));
    b.quad([w0, low0, z0], [w0, high0, z0], [w1, high1, z1], [w1, low1, z1], color);
    b.quad([-w0, high0, z0], [-w0, low0, z0], [-w1, low1, z1], [-w1, high1, z1], color);
  }
  const cap = (i: number, back: boolean) => {
    const [z, low, high] = stations[i] as [number, number, number];
    const w = half[i] as number;
    const corners: P3[] = [
      [-w, low, z],
      [w, low, z],
      [w, high, z],
      [-w, high, z],
    ];
    const [p, q, r, s] = (back ? [...corners].reverse() : corners) as [P3, P3, P3, P3];
    b.quad(p, q, r, s, shaded(color, 0.85));
  };
  cap(0, true);
  cap(stations.length - 1, false);
}

export interface CarMeshes {
  body: Mesh;
  /** Brake and tail lights, whose glow changes. */
  lights: Mesh;
  wheels: Mesh[];
  shadow: Mesh;
}

/** An original low wedge coupe: wide rear arches, one cream stripe, round tail lights, a ducktail. */
export function buildCar(scene: Scene): CarMeshes {
  const b = new Builder();
  const glass = COLOR.ink;
  const shell: Profile = [
    [-2.15, -0.42, 0.06],
    [-1.75, -0.55, 0.1],
    [-0.7, -0.55, 0.04],
    [0.7, -0.55, 0.0],
    [1.65, -0.55, -0.16],
    [2.15, -0.45, -0.28],
  ];
  loft(b, shell, [0.84, 0.92, 0.88, 0.9, 0.86, 0.68], COLOR.carBody);
  // Cabin: dark glass with a body-colour roof.
  const cabin: Profile = [
    [-1.35, 0.0, 0.12],
    [-0.7, 0.0, 0.52],
    [0.1, 0.0, 0.52],
    [0.95, -0.04, 0.02],
  ];
  loft(b, cabin, [0.68, 0.64, 0.64, 0.7], glass);
  b.box(0, 0.525, -0.3, 0.6, 0.025, 0.42, COLOR.carBody);
  // One stripe from nose to tail, and a dark panel behind the tail lights.
  const stripe = (z0: number, y0: number, z1: number, y1: number) =>
    b.quad([0.16, y0, z0], [-0.16, y0, z0], [-0.16, y1, z1], [0.16, y1, z1], COLOR.cream);
  stripe(-2.18, 0.189, -1.86, 0.189);
  stripe(-1.84, 0.098, -1.35, 0.084);
  stripe(-0.72, 0.556, 0.12, 0.556);
  stripe(0.92, 0.012, 1.65, -0.148);
  stripe(1.65, -0.148, 2.15, -0.268);
  b.quad(
    [-0.78, 0.035, -2.158],
    [0.78, 0.035, -2.158],
    [0.78, -0.24, -2.158],
    [-0.78, -0.24, -2.158],
    glass,
  );
  // Wide arches over the wheels, wider at the back.
  for (const side of [-1, 1]) {
    b.box(side * 0.96, -0.04, -1.2, 0.14, 0.1, 0.55, COLOR.carBody);
    b.box(side * 0.89, -0.18, 1.3, 0.13, 0.07, 0.48, COLOR.carBody);
    b.box(side * 0.83, 0.04, 0.55, 0.12, 0.05, 0.09, glass);
    b.box(side * 0.55, -0.2, 2.12, 0.18, 0.05, 0.05, rgb("#FFF1C4"));
  }
  // Ducktail and bumpers.
  b.box(0, 0.14, -2.02, 0.82, 0.045, 0.16, COLOR.carBody);
  b.box(0, -0.4, -2.16, 0.78, 0.09, 0.05, glass);
  b.box(0, -0.45, 2.13, 0.7, 0.07, 0.07, glass);
  const paint = lit(scene, "car-body");
  // A little of its own light, so the car still reads in the shade.
  paint.emissiveColor.set(0.25, 0.22, 0.22);
  const body = b.mesh("car-body", scene, paint);

  const tail = new Builder();
  for (const x of [-0.62, -0.38, 0.38, 0.62]) {
    const rim = (i: number): P3 => [
      x + Math.cos((i * Math.PI) / 4) * 0.1,
      -0.1 + Math.sin((i * Math.PI) / 4) * 0.1,
      -2.165,
    ];
    for (let i = 0; i < 8; i++) tail.tri([x, -0.1, -2.165], rim(i + 1), rim(i), [1, 0.3, 0.2]);
  }
  const glow = unlit(scene, "car-lights");
  glow.backFaceCulling = false;
  const lights = tail.mesh("car-lights", scene, glow);

  const wheelMaterial = lit(scene, "wheel");
  const wheels = [0, 1, 2, 3].map((n) => buildWheel(n).mesh(`wheel-${n}`, scene, wheelMaterial));

  const blob = new Builder();
  // A rounded rectangle, about the car's own outline.
  const round = (v: number) => Math.sign(v) * Math.sqrt(Math.abs(v));
  const edge = (i: number): P3 => [
    round(Math.cos((i * Math.PI) / 8)) * 1.08,
    0,
    round(Math.sin((i * Math.PI) / 8)) * 2.25,
  ];
  for (let i = 0; i < 16; i++)
    blob.tri([0, 0, 0], edge(i + 1), edge(i), [0, 0, 0], undefined, undefined);
  const dark = unlit(scene, "blob");
  dark.alpha = 0.38;
  dark.zOffset = -6;
  dark.disableDepthWrite = true;
  const shadow = blob.mesh("car-shadow", scene, dark);
  return { body, lights, wheels, shadow };
}

/** A ten-sided tyre with a pale five-spoke face, turning about x. */
function buildWheel(n: number): Builder {
  const b = new Builder();
  const radius = 0.35;
  const half = 0.15;
  const out = n % 2 === 0 ? 1 : -1;
  const rim = (i: number, x: number, r: number): P3 => [
    x,
    Math.cos((i * Math.PI) / 5) * r,
    Math.sin((i * Math.PI) / 5) * r,
  ];
  const tyre = rgb("#17151D");
  for (let i = 0; i < 10; i++) {
    b.quad(
      rim(i, -half, radius),
      rim(i + 1, -half, radius),
      rim(i + 1, half, radius),
      rim(i, half, radius),
      tyre,
    );
    b.tri([half, 0, 0], rim(i, half, radius), rim(i + 1, half, radius), tyre);
    b.tri([-half, 0, 0], rim(i + 1, -half, radius), rim(i, -half, radius), tyre);
    const face = out * (half + 0.006);
    const silver = i % 2 === 0 ? COLOR.cream : shaded(COLOR.cream, 0.45);
    const a = rim(i, face, 0.23);
    const c = rim(i + 1, face, 0.23);
    if (out === 1) b.tri([face, 0, 0], a, c, silver);
    else b.tri([face, 0, 0], c, a, silver);
  }
  return b;
}
