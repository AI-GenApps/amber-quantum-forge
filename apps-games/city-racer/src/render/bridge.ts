import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { Builder, type P3 } from "./geometry";
import { unlit } from "./materials";
import { COLOR, mix, type Rgb, rgb, shaded } from "./palette";

/** Where the Brooklyn Bridge's two towers stand, x and z. Estimated, not surveyed. */
const MANHATTAN_TOWER = [940, -145] as const;
const BROOKLYN_TOWER = [1295, 185] as const;

const DECK = 41;
const TOP = 105;
const HALF_WIDTH = 17;

/** Fog would swallow it, so its haze is painted in and the material ignores the scene's. */
const hazed = (c: Rgb): Rgb => mix(c, COLOR.fog, 0.22);
const STONE = hazed(rgb("#A9765E"));
const STONE_SHADE = shaded(STONE, 0.72);
const CABLE = hazed(rgb("#5A4652"));

export function buildBridge(scene: Scene): Mesh {
  const b = new Builder();
  const [ax, az] = MANHATTAN_TOWER;
  const [bx, bz] = BROOKLYN_TOWER;
  const span = Math.hypot(bx - ax, bz - az);
  const dx = (bx - ax) / span;
  const dz = (bz - az) / span;
  /** Along the bridge from the Manhattan tower, up, and across it. */
  const at = (s: number, y: number, across: number): P3 => [
    ax + dx * s - dz * across,
    y,
    az + dz * s + dx * across,
  ];

  for (const s of [0, span]) {
    const [x, , z] = at(s, 0, 0);
    // Three piers and two pointed arches above the deck.
    for (const across of [-HALF_WIDTH, 0, HALF_WIDTH]) {
      const [px, , pz] = at(s, 0, across);
      b.box(px, TOP * 0.42, pz, 3.6, TOP * 0.42, 6, STONE, dx, dz);
    }
    b.box(x, TOP * 0.92, z, HALF_WIDTH + 3.6, TOP * 0.08, 6, STONE, dx, dz);
    b.box(x, TOP + 2, z, HALF_WIDTH + 5, 2, 7, STONE_SHADE, dx, dz);
    b.box(x, DECK * 0.5, z, HALF_WIDTH + 3, DECK * 0.5, 7, STONE_SHADE, dx, dz);
    for (const side of [-1, 1]) {
      for (const face of [-6, 6]) {
        const left = side * HALF_WIDTH - 13.4 * (side > 0 ? 1 : 0) - (side > 0 ? 0 : -3.6);
        const right = left + 9.8;
        const middle = (left + right) / 2;
        const crown = TOP * 0.84;
        const spring = TOP * 0.66;
        // The stone left between the opening and the block above, on both sides of the point.
        const p = (across: number, y: number) => at(s + face, y, across);
        b.tri(p(left, spring), p(left, crown), p(middle, crown), STONE);
        b.tri(p(middle, crown), p(left, crown), p(left, spring), STONE);
        b.tri(p(right, crown), p(right, spring), p(middle, crown), STONE);
        b.tri(p(middle, crown), p(right, spring), p(right, crown), STONE);
      }
    }
  }

  const deckFrom = -170;
  const deckTo = span + 170;
  const [cx, , cz] = at((deckFrom + deckTo) / 2, 0, 0);
  b.box(cx, DECK - 1.5, cz, HALF_WIDTH * 0.8, 1.5, (deckTo - deckFrom) / 2, CABLE, dx, dz);

  const strip = (from: P3, to: P3, thick: number) => {
    const a: P3 = [from[0], from[1] - thick, from[2]];
    const c: P3 = [to[0], to[1] - thick, to[2]];
    b.quad(a, c, to, from, CABLE);
    b.quad(from, to, c, a, CABLE);
  };
  for (const across of [-HALF_WIDTH + 2, HALF_WIDTH - 2]) {
    const y = (s: number): number => {
      if (s < 0) return DECK + (TOP - DECK) * Math.max(0, 1 + s / 170) ** 1.5;
      if (s > span) return DECK + (TOP - DECK) * Math.max(0, 1 - (s - span) / 170) ** 1.5;
      return DECK + 3 + (TOP - DECK - 3) * ((2 * s) / span - 1) ** 2;
    };
    const steps = 24;
    for (let i = 0; i < steps; i++) {
      const s0 = deckFrom + ((deckTo - deckFrom) * i) / steps;
      const s1 = deckFrom + ((deckTo - deckFrom) * (i + 1)) / steps;
      strip(at(s0, y(s0), across), at(s1, y(s1), across), 1.1);
      strip(at(s0, y(s0), across), at(s0, DECK, across), 0.5);
    }
    for (const tower of [0, span])
      for (let k = 1; k <= 5; k++)
        for (const way of [-1, 1])
          strip(at(tower, TOP - 6, across), at(tower + way * k * 24, DECK, across), 0.45);
  }

  const material = unlit(scene, "bridge");
  material.fogEnabled = false;
  material.backFaceCulling = false;
  return b.mesh("brooklyn-bridge", scene, material);
}
