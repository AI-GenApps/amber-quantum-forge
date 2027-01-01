/** Building shade on the ground. The sun never moves, so it is baked into the map. */
import type { Building } from "./buildings";
import { add, at, M, oriented, type Pt, type Ring, simplifyRing } from "./geom";
import { difference, flatten, intersection, type Polygon, type Shape, union } from "./shapes";

const SUN_HEIGHT = (24 * Math.PI) / 180;
/** Light travels toward the east-north-east, as [east, north]. */
const SHADOW: Pt = [0.6691, 0.7431];

export function shade(buildings: Building[], land: Shape, footprints: Shape): Polygon[] {
  const parts: Ring[] = [];
  for (const { outer, height } of buildings) {
    const reach = Math.min(height, 400 * M) / Math.tan(SUN_HEIGHT);
    const cast: Pt = [Math.round(SHADOW[0] * reach), Math.round(SHADOW[1] * reach)];
    parts.push(
      outer,
      outer.map((p) => add(p, cast)),
    );
    for (let i = 0; i < outer.length; i++) {
      const a = at(outer, i);
      const b = at(outer, i + 1);
      parts.push(oriented([a, b, add(b, cast), add(a, cast)], true));
    }
  }
  const joined = flatten(union(parts))
    .map((ring) => simplifyRing(ring, 1.5 * M))
    .filter((ring) => ring.length >= 3);
  return difference(flatten(intersection(joined, land)), footprints);
}
