import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import "@babylonjs/core/Engines/Extensions/engine.rawTexture.js";
import type { Scene } from "@babylonjs/core/scene.js";

const SIZE = 512;
const CELLS = 90;

export function random(seed: number): () => number {
  let s = seed % 2147483647 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** Smooth value noise that tiles over the texture. */
function layer(cells: number, next: () => number): (x: number, y: number) => number {
  const grid = Float32Array.from({ length: cells * cells }, next);
  const at = (i: number, j: number) => grid[(j % cells) * cells + (i % cells)] as number;
  return (x, y) => {
    const u = (x / SIZE) * cells;
    const v = (y / SIZE) * cells;
    const i = Math.floor(u);
    const j = Math.floor(v);
    const a = (u - i) * (u - i) * (3 - 2 * (u - i));
    const b = (v - j) * (v - j) * (3 - 2 * (v - j));
    const low = at(i, j) * (1 - a) + at(i + 1, j) * a;
    const high = at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a;
    return low * (1 - b) + high * b;
  };
}

/** R fine grain, G medium blotches, B broad blotches, A dark along the edges of cells. */
function noisePixels(): Uint8Array {
  const next = random(7);
  const [l4, l8, l16, l32, l64, l128] = [4, 8, 16, 32, 64, 128].map((c) => layer(c, next)) as [
    (x: number, y: number) => number,
    (x: number, y: number) => number,
    (x: number, y: number) => number,
    (x: number, y: number) => number,
    (x: number, y: number) => number,
    (x: number, y: number) => number,
  ];
  // Cell points in buckets, so each pixel only looks at the ones around it.
  const per = Math.round(Math.sqrt(CELLS));
  const step = SIZE / per;
  const points = Array.from({ length: per * per }, (_, k) => [
    ((k % per) + next()) * step,
    (Math.floor(k / per) + next()) * step,
  ]);
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const k = (y * SIZE + x) * 4;
      data[k] = 255 * (next() * 0.6 + l128(x, y) * 0.4);
      data[k + 1] = 255 * (l16(x, y) * 0.5 + l32(x, y) * 0.3 + l64(x, y) * 0.2);
      data[k + 2] = 255 * (l4(x, y) * 0.6 + l8(x, y) * 0.4);
      const wx = x + 22 * (l32(x, y) - 0.5);
      const wy = y + 22 * (l32(y, x) - 0.5);
      let first = 1e9;
      let second = 1e9;
      const ci = Math.floor(wx / step);
      const cj = Math.floor(wy / step);
      for (let j = cj - 2; j <= cj + 2; j++) {
        for (let i = ci - 2; i <= ci + 2; i++) {
          const wi = ((i % per) + per) % per;
          const wj = ((j % per) + per) % per;
          const p = points[wj * per + wi] as number[];
          const dx = wx - ((p[0] as number) + (i - wi) * step);
          const dy = wy - ((p[1] as number) + (j - wj) * step);
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < first) {
            second = first;
            first = d;
          } else if (d < second) second = d;
        }
      }
      data[k + 3] = 255 * Math.min(1, (second - first) / 3);
    }
  }
  return data;
}

export function noiseTexture(scene: Scene): RawTexture {
  const texture = RawTexture.CreateRGBATexture(
    noisePixels(),
    SIZE,
    SIZE,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  );
  texture.name = "noise";
  texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE;
  return texture;
}
