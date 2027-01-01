import { CHROME, DARK, matte } from "./carShapes";
import type { Builder, P3 } from "./geometry";
import { rgb } from "./palette";
import type { Finish } from "./skin";

const TYRE = matte(rgb("#1B1A20"));
const WELL = matte(rgb("#0C0B10"));

/** Six sides, a tread and two flat faces: for distance and for parked vehicles. */
export function roughWheel(
  b: Builder,
  [x, y, z]: P3,
  radius: number,
  width: number,
  out: 1 | -1,
): void {
  const at = (i: number, dx: number, r: number): P3 => {
    const a = (i / 6) * Math.PI * 2;
    return [x + dx * out, y + Math.cos(a) * r, z + Math.sin(a) * r];
  };
  const half = width / 2;
  for (let i = 0; i < 6; i++) {
    const angle = ((i + 0.5) / 6) * Math.PI * 2;
    const radial: P3 = [0, Math.cos(angle), Math.sin(angle)];
    b.face(
      at(i, -half, radius),
      at(i + 1, -half, radius),
      at(i + 1, half, radius),
      at(i, half, radius),
      TYRE[0],
      radial,
      TYRE[1],
    );
    b.face(
      at(i, half, radius),
      at(i + 1, half, radius),
      at(i, half, 0),
      at(i, half, 0),
      TYRE[0],
      [out, 0, 0],
      TYRE[1],
    );
  }
}

/**
 * A wheel turning about x, its face toward `out`. `spokes` of 0 gives the blurred rim seen at speed.
 */
export function wheel(
  b: Builder,
  [x, y, z]: P3,
  radius: number,
  width: number,
  segments: number,
  out: 1 | -1,
  spokes = 5,
): void {
  const at = (i: number, dx: number, r: number): P3 => {
    const a = (i / segments) * Math.PI * 2;
    return [x + dx * out, y + Math.cos(a) * r, z + Math.sin(a) * r];
  };
  const half = width / 2;
  const put = (a: P3, c: P3, d: P3, e: P3, [color, id]: Finish, hint: P3) =>
    b.face(a, c, d, e, color, hint, id);
  const tyre: [number, number][] = [
    [-half, 0.7],
    [-half, 0.9],
    [-half * 0.6, 1],
    [half * 0.6, 1],
    [half, 0.9],
    [half, 0.72],
  ];
  for (let i = 0; i < segments; i++) {
    const angle = ((i + 0.5) / segments) * Math.PI * 2;
    const radial: [number, number] = [Math.cos(angle), Math.sin(angle)];
    for (let k = 0; k + 1 < tyre.length; k++) {
      const [x0, r0] = tyre[k] as [number, number];
      const [x1, r1] = tyre[k + 1] as [number, number];
      const tread = k === 2;
      const side = tread ? 0 : k < 2 ? -out : out;
      put(
        at(i, x0, r0 * radius),
        at(i + 1, x0, r0 * radius),
        at(i + 1, x1, r1 * radius),
        at(i, x1, r1 * radius),
        TYRE,
        [
          side,
          tread || k === 1 || k === 3 ? radial[0] : 0,
          tread || k === 1 || k === 3 ? radial[1] : 0,
        ],
      );
    }
    const face: P3 = [out, 0, 0];
    // The rim's lip, then the dark behind the spokes.
    put(
      at(i, half, 0.72 * radius),
      at(i + 1, half, 0.72 * radius),
      at(i + 1, half - 0.02, 0.62 * radius),
      at(i, half - 0.02, 0.62 * radius),
      CHROME,
      face,
    );
    const back = spokes ? WELL : CHROME;
    const depth = spokes ? half - 0.09 : half - 0.04;
    put(
      at(i, depth, 0.62 * radius),
      at(i + 1, depth, 0.62 * radius),
      at(i + 1, depth, 0.2 * radius),
      at(i, depth, 0.2 * radius),
      back,
      face,
    );
    put(
      at(i, half - 0.02, 0.2 * radius),
      at(i + 1, half - 0.02, 0.2 * radius),
      at(i, half, 0),
      at(i, half, 0),
      spokes ? CHROME : DARK,
      face,
    );
    // The inner face, towards the car.
    put(
      at(i, -half, 0.7 * radius),
      at(i + 1, -half, 0.7 * radius),
      at(i, -half, 0),
      at(i, -half, 0),
      WELL,
      [-out, 0, 0],
    );
  }
  for (let s = 0; s < spokes; s++) {
    const i = (s * segments) / spokes;
    const wide = (segments / spokes) * 0.2;
    put(
      at(i - wide * 1.6, half - 0.045, 0.16 * radius),
      at(i - wide * 0.6, half - 0.015, 0.64 * radius),
      at(i + wide * 0.6, half - 0.015, 0.64 * radius),
      at(i + wide * 1.6, half - 0.045, 0.16 * radius),
      CHROME,
      [out, 0, 0],
    );
  }
}
