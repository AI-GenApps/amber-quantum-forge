import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { CM } from "@city-racer/core/map";
import { cityMaterial } from "./cityPlugin";
import { Builder, normal, type P3 } from "./geometry";
import { random } from "./noise";
import { COLOR, type Rgb, shaded } from "./palette";
import type { Ground } from "./placing";
import { type Place, type Spread, spread } from "./spread";

/** Pale and purple, because each instance's crown colour tints it too: together a warm brown. */
const TRUNK: Rgb = [0.38, 0.28, 0.42];
const NEAR = 55;
const CROWN: P3 = [0, 4.3, 0];

/**
 * A leaf card round `at`, `half` wide, with normals pointing out of the crown so the light falls on
 * it like on a ball.
 */
function card(b: Builder, at: P3, turn: number, tip: number, half: number, tone: number): void {
  const right: P3 = [Math.cos(turn) * half, 0, Math.sin(turn) * half];
  const up: P3 = [
    -Math.sin(turn) * Math.sin(tip) * half,
    Math.cos(tip) * half,
    Math.cos(turn) * Math.sin(tip) * half,
  ];
  const corner = (u: number, v: number): P3 => [
    at[0] + right[0] * u + up[0] * v,
    at[1] + right[1] * u + up[1] * v,
    at[2] + right[2] * u + up[2] * v,
  ];
  const out = (p: P3): P3 => {
    const x = p[0] - CROWN[0];
    const y = p[1] - CROWN[1] + 0.9;
    const z = p[2] - CROWN[2];
    const length = Math.hypot(x, y, z) || 1;
    return [x / length, y / length, z / length];
  };
  const [p, q, r, s] = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
  const color: Rgb = [tone, tone, tone];
  b.soft([p, q, r], [out(p), out(q), out(r)], color, 1, [-1, -1, 1, -1, 1, 1]);
  b.soft([p, r, s], [out(p), out(r), out(s)], color, 1, [-1, -1, 1, 1, -1, 1]);
}

/** A tapered limb from `a` to `c`. */
function limb(b: Builder, a: P3, c: P3, r0: number, r1: number, sides: number): void {
  const ring = (at: P3, r: number, i: number): P3 => [
    at[0] + Math.cos((i / sides) * Math.PI * 2) * r,
    at[1],
    at[2] - Math.sin((i / sides) * Math.PI * 2) * r,
  ];
  for (let i = 0; i < sides; i++) {
    const p = [ring(a, r0, i), ring(a, r0, i + 1), ring(c, r1, i + 1), ring(c, r1, i)] as const;
    const n = normal(p[0], p[1], p[2]);
    b.soft([p[0], p[1], p[2]], [n, n, n], TRUNK);
    b.soft([p[0], p[2], p[3]], [n, n, n], TRUNK);
  }
}

function nearTree(): Builder {
  const b = new Builder();
  const next = random(5);
  limb(b, [0, 0, 0], [0, 2.4, 0], 0.22, 0.15, 7);
  limb(b, [0, 2.2, 0], [0.75, 3.7, 0.2], 0.12, 0.05, 5);
  limb(b, [0, 2.3, 0], [-0.6, 3.9, -0.4], 0.11, 0.05, 5);
  // Rings of cards round the crown, and one on top.
  for (let i = 0; i < 8; i++) {
    const angle = i * 2.399;
    const r = 0.85 + next() * 0.35;
    const y = 3.5 + (i % 3) * 0.65 + next() * 0.3;
    card(
      b,
      [Math.cos(angle) * r, y, Math.sin(angle) * r],
      angle + 1.4,
      (next() - 0.5) * 0.8,
      1.15,
      0.82 + (i % 3) * 0.14,
    );
  }
  for (let i = 0; i < 3; i++) card(b, [0, 4.5 + i * 0.3, 0], (i * Math.PI) / 3, 0, 1.45, 1.05);
  card(b, [0, 5.2, 0], 0, 1.45, 1.35, 1.15);
  return b;
}

function farTree(): Builder {
  const b = new Builder();
  limb(b, [0, 0, 0], [0, 3, 0], 0.22, 0.16, 3);
  for (let i = 0; i < 2; i++) card(b, [0, 4.4, 0], (i * Math.PI) / 2, 0, 1.9, 1);
  card(b, [0, 4.8, 0], 0.5, 1.5, 1.6, 1.1);
  return b;
}

/** Every tree of the map, drawn in full near the eye and as a few cards further off. */
export function buildTrees(
  scene: Scene,
  trees: readonly number[],
  ground: Ground,
): { meshes: Mesh[]; spread: Spread } {
  const material = cityMaterial(scene, "tree", "leaf");
  material.backFaceCulling = false;
  const places: Place[] = [];
  for (let i = 0; i + 2 < trees.length; i += 3) {
    const x = (trees[i] as number) * CM;
    const z = (trees[i + 1] as number) * CM;
    if (!ground.open(x, z, 0.8)) continue;
    const color = shaded(
      COLOR.crowns[(i / 3) % COLOR.crowns.length] as Rgb,
      0.9 + ((i * 0.13) % 0.25),
    );
    places.push({ x, z, size: (trees[i + 2] as number) / 100, turn: i, data: [...color, 1] });
  }
  const near = nearTree().mesh("trees-near", scene, material);
  const far = farTree().mesh("trees-far", scene, material);
  return {
    meshes: [near, far],
    spread: spread(
      [
        { mesh: near, from: 0, to: NEAR },
        { mesh: far, from: NEAR, to: 1500 },
      ],
      places,
      "cityPaint",
    ),
  };
}
