/** The two raw sources, projected. */

import { project } from "./config";
import type { Pt, Ring } from "./geom";

export interface Way {
  tags: Record<string, string>;
  line: Pt[];
}

export interface Footprint {
  bin: string;
  /** Roof height in metres, 0 when unknown. */
  height: number;
  /** Year built, 0 when unknown. */
  year: number;
  outer: Ring;
  holes: Ring[];
}

interface RawBuilding {
  properties: Record<string, string | null>;
  geometry: { type: string; coordinates: number[][][][] };
}

interface RawWay {
  type: string;
  id: number;
  tags?: Record<string, string>;
  geometry?: { lat: number; lon: number }[];
}

export interface Streets {
  ways: Way[];
  /** YYYY-MM-DD of the OpenStreetMap snapshot. */
  date: string;
}

const points = (ring: readonly number[][]): Ring => {
  const out = ring.map(([lon = 0, lat = 0]) => project(lon, lat));
  // GeoJSON repeats the first point, and rounding can make neighbours equal.
  return out.filter((p, i) => {
    const next = out[(i + 1) % out.length];
    return !next || p[0] !== next[0] || p[1] !== next[1];
  });
};

export function readBuildings(text: string): Footprint[] {
  const raw = JSON.parse(text) as { features: RawBuilding[] };
  return raw.features.flatMap(({ properties, geometry }) => {
    if (geometry.type !== "MultiPolygon") throw new Error(`unexpected ${geometry.type} footprint`);
    return geometry.coordinates.map(([outer = [], ...holes]) => ({
      bin: properties.bin ?? "",
      height: Number(properties.height_roof ?? 0) * 0.3048,
      year: Number(properties.construction_year ?? 0),
      outer: points(outer),
      holes: holes.map(points),
    }));
  });
}

export function readStreets(text: string): Streets {
  const raw = JSON.parse(text) as { osm3s: { timestamp_osm_base: string }; elements: RawWay[] };
  const ways = raw.elements
    .filter((e) => e.type === "way" && e.geometry)
    .sort((a, b) => a.id - b.id)
    .map((e) => ({
      tags: e.tags ?? {},
      line: (e.geometry ?? []).map((g) => project(g.lon, g.lat)),
    }));
  return { ways, date: raw.osm3s.timestamp_osm_base.slice(0, 10) };
}
