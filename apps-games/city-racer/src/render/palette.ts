export type Rgb = readonly [number, number, number];

export function rgb(hex: string): Rgb {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

export const shaded = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k];

/** "Copper Hour": a low south-west sun, warm stone, teal glass, indigo shade, peach haze. */
export const COLOR = {
  sun: rgb("#FFC07A"),
  skyTop: rgb("#8FA6D8"),
  skyGround: rgb("#6B4A55"),
  fog: rgb("#F0B08A"),
  road: rgb("#4A4654"),
  kerb: rgb("#E6D3BC"),
  paving: rgb("#B9A698"),
  shade: rgb("#1B1F4A"),
  park: rgb("#7E9A4E"),
  trunk: rgb("#5B4038"),
  crowns: [rgb("#8FA348"), rgb("#C98B3B"), rgb("#B5563A")],
  water: rgb("#2F6F7E"),
  glitter: rgb("#F7B27A"),
  marking: rgb("#F3E3C8"),
  limestone: rgb("#E8CFAE"),
  brick: rgb("#B4603F"),
  sandstone: rgb("#D39A68"),
  darkBrick: rgb("#7A3F3A"),
  whiteStone: rgb("#F1E2CC"),
  teal: rgb("#3E7C86"),
  blueGlass: rgb("#4A6A9C"),
  bronze: rgb("#8A5A44"),
  copper: rgb("#6FA893"),
  roof: rgb("#8D7A76"),
  barrierLight: rgb("#F4EBDD"),
  barrierHot: rgb("#FF5A36"),
  ink: rgb("#1F2547"),
  cream: rgb("#FFF3DF"),
  carBody: rgb("#FF4B2E"),
  good: rgb("#5FD0A5"),
  steel: rgb("#9DBBA5"),
  pier: rgb("#A98267"),
} as const;

/** Unit direction the sunlight travels: from bearing 222 degrees, 24 degrees up. */
export const SUN_TRAVEL = [0.611, -0.407, -0.679] as const;
