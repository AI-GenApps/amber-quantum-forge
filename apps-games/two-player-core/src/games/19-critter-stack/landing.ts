import { PLATFORM_TOP, TURN_ANGLE_STEPS } from "./constants";
import { outlineOf, pieceOutline } from "./geometry";
import { HULLS } from "./hulls";
import { platformOutline } from "./solver";
import type { HullId, Piece, Vec } from "./types";

/** Where a hovering piece would come to rest if it were dropped straight down, by plain geometry. */
export interface Landing {
  /** False when the piece misses every surface and falls off. */
  readonly landed: boolean;
  /** Centre height at rest. */
  readonly y: number;
  /** The span the piece rests on (its contact points), left and right. */
  readonly left: number;
  readonly right: number;
  /** Width of the support. */
  readonly width: number;
  /** How far inside the support the centre of mass lies; negative means it would tip. */
  readonly margin: number;
  /** Height spread of the surface under the piece (0 is flat). */
  readonly flatness: number;
  /** Height spread of the piece's own top after landing (0 is a flat top). */
  readonly topSpread: number;
}

/** Contact points count when the gap is under this many units. */
const TOUCH = 0.35;
const SAMPLES = 9;
/** Surface height used where there is nothing at all under a sample. */
const VOID_Y = PLATFORM_TOP + 30;

const yOnSegment = (a: Vec, b: Vec, x: number): number | null => {
  if (a.x === b.x || x < Math.min(a.x, b.x) - 1e-9 || x > Math.max(a.x, b.x) + 1e-9) return null;
  return a.y + ((x - a.x) / (b.x - a.x)) * (b.y - a.y);
};

const edgesOf = (poly: readonly Vec[]): readonly (readonly [Vec, Vec])[] =>
  poly.map((a, i) => [a, poly[(i + 1) % poly.length] as Vec] as const);

/** The outlines a falling piece can hit: the platform and every piece on it. */
export const obstacles = (pieces: readonly Piece[]): readonly (readonly Vec[])[] => [
  platformOutline(),
  ...pieces.map(pieceOutline),
];

/** The lowest y of any surface at x (smaller y is higher), or null when nothing is there. */
const surfaceAt = (polys: readonly (readonly Vec[])[], x: number): number | null => {
  let best: number | null = null;
  for (const poly of polys) {
    for (const [a, b] of edgesOf(poly)) {
      const y = yOnSegment(a, b, x);
      if (y !== null && (best === null || y < best)) best = y;
    }
  }
  return best;
};

/** How far the candidate can fall before it touches something; Infinity when it never does. */
const fallDistance = (polys: readonly (readonly Vec[])[], piece: readonly Vec[]): number => {
  let d = Number.POSITIVE_INFINITY;
  const pieceEdges = edgesOf(piece);
  for (const poly of polys) {
    const edges = edgesOf(poly);
    for (const v of piece) {
      for (const [a, b] of edges) {
        const y = yOnSegment(a, b, v.x);
        if (y !== null && y - v.y > -1e-9) d = Math.min(d, y - v.y);
      }
    }
    for (const u of poly) {
      for (const [a, b] of pieceEdges) {
        const y = yOnSegment(a, b, u.x);
        if (y !== null && u.y - y > -1e-9) d = Math.min(d, u.y - y);
      }
    }
  }
  return d;
};

const spread = (values: readonly number[]): number =>
  values.length === 0 ? 0 : Math.max(...values) - Math.min(...values);

const sampleXs = (left: number, right: number): number[] =>
  Array.from({ length: SAMPLES }, (_, i) => left + ((right - left) * i) / (SAMPLES - 1));

/** The landing of `hull` turned `turns` times, dropped straight down at `x` from height `startY`. */
export const landOn = (
  pieces: readonly Piece[],
  hull: HullId,
  x: number,
  turns: number,
  startY: number,
): Landing => {
  const polys = obstacles(pieces);
  const angle = (turns * 2 * Math.PI) / TURN_ANGLE_STEPS;
  const start = outlineOf(hull, x, startY, angle);
  const d = fallDistance(polys, start);
  if (!Number.isFinite(d)) {
    return {
      landed: false,
      y: startY,
      left: x,
      right: x,
      width: 0,
      margin: -1,
      flatness: 99,
      topSpread: 0,
    };
  }
  const resting = outlineOf(hull, x, startY + d, angle);
  const touching: number[] = [];
  for (const v of resting) {
    const surface = surfaceAt(polys, v.x);
    if (surface !== null && surface - v.y < TOUCH) touching.push(v.x);
  }
  for (const poly of polys) {
    for (const u of poly) {
      const underside = lowerEdgeAt(resting, u.x);
      if (underside !== null && u.y - underside < TOUCH) touching.push(u.x);
    }
  }
  const minX = Math.min(...resting.map((p) => p.x));
  const maxX = Math.max(...resting.map((p) => p.x));
  const under = sampleXs(minX, maxX).map((sx) => surfaceAt(polys, sx) ?? VOID_Y);
  if (HULLS[hull].radius > 0) return circleLanding(startY + d, x, touching.length > 0, under);
  const left = Math.min(...touching);
  const right = Math.max(...touching);
  const hasSupport = touching.length > 0;
  const top = sampleXs(minX, maxX).map((sx) => topAt(resting, sx));
  return {
    landed: hasSupport,
    y: startY + d,
    left: hasSupport ? left : x,
    right: hasSupport ? right : x,
    width: hasSupport ? right - left : 0,
    margin: hasSupport ? Math.min(x - left, right - x) : -1,
    flatness: spread(under),
    topSpread: spread(top),
  };
};

/** The y of the underside of an outline at x (the larger y), or null when x is outside it. */
const lowerEdgeAt = (poly: readonly Vec[], x: number): number | null => {
  let lowest: number | null = null;
  for (const [a, b] of edgesOf(poly)) {
    const y = yOnSegment(a, b, x);
    if (y !== null && (lowest === null || y > lowest)) lowest = y;
  }
  return lowest;
};

/** The y of the top of an outline at x (the smaller y); samples outside the outline count as the edge. */
const topAt = (poly: readonly Vec[], x: number): number => {
  const y = surfaceAt([poly], x);
  return y ?? Math.min(...poly.map((p) => p.y));
};

/**
 * A circle rests where the surface under it is flat or a dip: it is safe there and rolls away
 * from a hump, a slope or an edge, whatever its single touching point says.
 */
const circleLanding = (
  y: number,
  x: number,
  touches: boolean,
  under: readonly number[],
): Landing => {
  const ends = Math.max(under[0] as number, under[under.length - 1] as number);
  const middle = under[Math.floor(under.length / 2)] as number;
  const flatness = spread(under);
  const dip = middle >= ends - 0.2 && flatness < VOID_Y - PLATFORM_TOP;
  // Perched on a shoulder (resting higher than the surface at its centre) it will roll off.
  const perched = y < middle - HULLS.puff.radius - 0.4;
  const stable = touches && dip && !perched;
  return {
    landed: touches,
    y,
    left: x - (stable ? 6 : 0),
    right: x + (stable ? 6 : 0),
    width: stable ? 12 : 0,
    margin: stable ? (flatness < 0.35 ? 6 : 4) : -1,
    flatness,
    topSpread: 0,
  };
};
