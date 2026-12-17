import type { HullId, Vec } from "./types";

/** The six hulls, in the order the sequence draws them. */
export const HULL_IDS: readonly HullId[] = ["puff", "bun", "snail", "cub", "wedge", "shell"];

export interface HullShape {
  readonly id: HullId;
  /** Circle radius, or 0 for a polygon. */
  readonly radius: number;
  /** Counter-clockwise outline around the centre of mass; empty for the circle. */
  readonly verts: readonly Vec[];
  readonly area: number;
  /** Moment of inertia about the centre of mass at density 1. */
  readonly inertia: number;
  /** Distance from the centre to the farthest point. */
  readonly reach: number;
}

const signedArea = (verts: readonly Vec[]): number => {
  let sum = 0;
  verts.forEach((a, i) => {
    const b = verts[(i + 1) % verts.length] as Vec;
    sum += a.x * b.y - b.x * a.y;
  });
  return sum / 2;
};

/** Moves the outline so its centroid is the origin, and turns it counter-clockwise. */
const centred = (outline: readonly Vec[]): readonly Vec[] => {
  const area = signedArea(outline);
  let cx = 0;
  let cy = 0;
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length] as Vec;
    const cross = a.x * b.y - b.x * a.y;
    cx += (a.x + b.x) * cross;
    cy += (a.y + b.y) * cross;
  });
  const shifted = outline.map((p) => ({ x: p.x - cx / (6 * area), y: p.y - cy / (6 * area) }));
  return area < 0 ? shifted.slice().reverse() : shifted;
};

const polygonInertia = (verts: readonly Vec[]): number => {
  let numerator = 0;
  let denominator = 0;
  verts.forEach((a, i) => {
    const b = verts[(i + 1) % verts.length] as Vec;
    const cross = Math.abs(a.x * b.y - b.x * a.y);
    numerator += cross * (a.x * a.x + a.x * b.x + b.x * b.x + a.y * a.y + a.y * b.y + b.y * b.y);
    denominator += cross;
  });
  return (signedAreaAbs(verts) * numerator) / (6 * denominator);
};

const signedAreaAbs = (verts: readonly Vec[]): number => Math.abs(signedArea(verts));

const box = (hw: number, hh: number): readonly Vec[] => [
  { x: -hw, y: -hh },
  { x: hw, y: -hh },
  { x: hw, y: hh },
  { x: -hw, y: hh },
];

const hexagon = (radius: number): readonly Vec[] =>
  Array.from({ length: 6 }, (_, k) => ({
    x: radius * Math.cos((k * Math.PI) / 3),
    y: radius * Math.sin((k * Math.PI) / 3),
  }));

const polygon = (id: HullId, outline: readonly Vec[]): HullShape => {
  const verts = centred(outline);
  return {
    id,
    radius: 0,
    verts,
    area: signedAreaAbs(verts),
    inertia: polygonInertia(verts),
    reach: Math.max(...verts.map((v) => Math.hypot(v.x, v.y))),
  };
};

const PUFF_RADIUS = 5;

/** Puff circle r 5, bun 16x8, snail 8x16, cub 11x11, wedge base 14 height 11, shell hex r 7. */
export const HULLS: Readonly<Record<HullId, HullShape>> = {
  puff: {
    id: "puff",
    radius: PUFF_RADIUS,
    verts: [],
    area: Math.PI * PUFF_RADIUS ** 2,
    inertia: (Math.PI * PUFF_RADIUS ** 4) / 2,
    reach: PUFF_RADIUS,
  },
  bun: polygon("bun", box(8, 4)),
  snail: polygon("snail", box(4, 8)),
  cub: polygon("cub", box(5.5, 5.5)),
  wedge: polygon("wedge", [
    { x: -7, y: 11 },
    { x: 7, y: 11 },
    { x: 0, y: 0 },
  ]),
  shell: polygon("shell", hexagon(7)),
};

export const isHullId = (value: unknown): value is HullId =>
  typeof value === "string" && value in HULLS;
