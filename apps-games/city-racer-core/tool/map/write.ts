/** Turns [x, north] geometry into the map file's x, z arrays and serialises it. */
import type { CityMap, FlatMesh } from "../../src/map/format";
import type { Pt } from "./geom";

/** x, z pairs. */
export const flat = (points: readonly Pt[]): number[] => points.flatMap(([x, n]) => [x, 0 - n]);

export const flipMesh = ({ xz, tri }: FlatMesh): FlatMesh => ({
  xz: xz.map((v, i) => (i % 2 === 1 ? 0 - v : v)),
  tri,
});

export const serialise = (map: CityMap): string => `${JSON.stringify(map)}\n`;
