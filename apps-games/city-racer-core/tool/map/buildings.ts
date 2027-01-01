import type { MapConfig } from "./config";
import {
  area,
  centroid,
  dist,
  M,
  oriented,
  type Pt,
  type Ring,
  selfCrossings,
  simplifyRing,
} from "./geom";
import type { Footprint } from "./input";
import { triangulate } from "./shapes";

export interface Building {
  outer: Ring;
  holes: Ring[];
  roof: number[];
  /** Centimetres. */
  height: number;
  style: number;
  landmark?: string;
}

const SMALL = 12 * M * M;
const MIN_HEIGHT = 2.5;

const footprintArea = (f: Footprint) =>
  Math.abs(area(f.outer)) - f.holes.reduce((sum, hole) => sum + Math.abs(area(hole)), 0);

/** Simplifies, and backs off the tolerance where simplifying would make the ring cross itself. */
function tidy(ring: Ring): Ring {
  for (const tolerance of [60, 30, 10]) {
    const out = simplifyRing(ring, tolerance);
    if (selfCrossings(out).length === 0) return out;
  }
  return ring;
}

/** A small stable number per building, for choices that must not change between builds. */
function hash(text: string): number {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

function style(bin: string, year: number, height: number): number {
  if (year <= 0) return 7;
  if (year < 1945) return height < 30 ? (hash(bin) % 2 === 0 ? 0 : 1) : 2;
  if (year <= 1975) return 3;
  if (year <= 1995) return 4;
  return height >= 100 ? 5 : 6;
}

export function buildBuildings(footprints: Footprint[], config: MapConfig): Building[] {
  const kept = footprints.filter((f) => f.outer.length >= 3 && footprintArea(f) >= SMALL);
  const measured = kept
    .filter((f) => f.height >= MIN_HEIGHT)
    .map((f) => ({ at: centroid(f.outer), height: f.height }));
  const guess = (f: Footprint): number => {
    if (footprintArea(f) < 60 * M * M) return 4;
    const here: Pt = centroid(f.outer);
    const near = [...measured]
      .sort((a, b) => dist(a.at, here) - dist(b.at, here))
      .slice(0, 5)
      .map((m) => m.height)
      .sort((a, b) => a - b);
    return Math.min(20, near[Math.floor(near.length / 2)] ?? 4);
  };

  // A landmark goes on the largest footprint of its building number.
  const landmarkOn = new Map<string, Footprint>();
  for (const f of kept) {
    const best = landmarkOn.get(f.bin);
    if (config.landmarks[f.bin] && (!best || footprintArea(f) > footprintArea(best)))
      landmarkOn.set(f.bin, f);
  }

  return kept.map((f) => {
    const height = f.height >= MIN_HEIGHT ? f.height : guess(f);
    const outer = oriented(tidy(f.outer), true);
    const holes = f.holes
      .filter((hole) => Math.abs(area(hole)) >= 4 * M * M)
      .map((hole) => oriented(tidy(hole), false));
    const building: Building = {
      outer,
      holes,
      roof: triangulate(outer, holes),
      height: Math.round(height * M),
      style: style(f.bin, f.year, height),
    };
    if (landmarkOn.get(f.bin) === f) building.landmark = config.landmarks[f.bin] as string;
    return building;
  });
}
