import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { type CityMap, EDGE, MAP_FORMAT, SURFACE_KINDS, type SurfaceKind } from "../../src/index";
import { MAPS } from "../../tool/map/config";
import {
  area,
  at,
  inRing,
  type Pt,
  type Ring,
  SegmentGrid,
  segmentsCross,
  selfCrossings,
} from "../../tool/map/geom";
import {
  flatten,
  intersection,
  type Polygon,
  type Shape,
  shapeArea,
  union,
} from "../../tool/map/shapes";

/** What differs from route to route. */
const EXPECTED: Record<string, { metres: [number, number]; streets: string[] }> = {
  // The map data calls the short stretch the design names Water Street part of State Street.
  "harbor-loop": {
    metres: [2400, 2500],
    streets: [
      "South Street",
      "Maiden Lane",
      "Liberty Street",
      "Broadway",
      "State Street",
      "Whitehall Street",
      "South Street",
    ],
  },
  "hudson-run": {
    metres: [2300, 2420],
    streets: [
      "West Street",
      "Vesey Street",
      "Church Street",
      "Trinity Place",
      "Greenwich Street",
      "Battery Place",
      "West Street",
    ],
  },
  "seaport-dash": {
    metres: [2280, 2400],
    streets: [
      "South Street",
      "Peck Slip",
      "Pearl Street",
      "Frankfort Street",
      "Park Row",
      "Broadway",
      "Fulton Street",
      "Water Street",
      "Maiden Lane",
      "South Street",
    ],
  },
};

describe.each(MAPS)("map file for $circuit.name", (config) => {
  const expected = EXPECTED[config.circuit.id] as (typeof EXPECTED)[string];
  const text = readFileSync(new URL(`../../content/maps/${config.id}.json`, import.meta.url));
  const map = JSON.parse(text.toString()) as CityMap;
  const { circuit } = map;

  /** x, z pairs back to [x, north], where anticlockwise is a positive area. */
  const points = (xz: readonly number[]): Ring =>
    Array.from({ length: xz.length / 2 }, (_, i) => [
      xz[i * 2] as number,
      -(xz[i * 2 + 1] as number),
    ]);

  function triangles(kind: SurfaceKind): Ring[] {
    const { xz, tri } = map.surfaces[kind];
    const corners = points(xz);
    return Array.from({ length: tri.length / 3 }, (_, i) =>
      tri.slice(i * 3, i * 3 + 3).map((v) => at(corners, v)),
    );
  }

  const joined = (shape: Shape): Shape => flatten(union(shape));
  const overlap = (a: Shape, b: Shape) => shapeArea(intersection(a, b));

  const footprints = map.buildings.map((b) => ({
    outer: points(b.ring),
    holes: (b.holes ?? []).map(points),
  }));
  const built = footprints.flatMap((b) => [b.outer, ...b.holes]);
  const walls = new SegmentGrid<null>();
  for (const ring of built) walls.addRing(ring, null);
  const inBuilding = (p: Pt) =>
    footprints.some((b) => inRing(p, b.outer) && !b.holes.some((h) => inRing(p, h)));

  // The shore is the coast inside the map; the north-east corner closes it into the land.
  const [, minZ, maxX] = map.bounds;
  const land: Ring = [...map.shore.flatMap(points), [maxX, -minZ]];
  const pier = triangles("pier");
  const onGround = (p: Pt) => inRing(p, land) || pier.some((t) => inRing(p, t));

  const line = points(circuit.line);
  const count = line.length;
  const leftNormal = (i: number): Pt => {
    const [a, b] = [at(line, i - 1), at(line, i + 1)];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [-(b[1] - a[1]) / length, (b[0] - a[0]) / length];
  };
  const wall = (side: 1 | -1): Ring =>
    line.map((p, i) => {
      const w = side * ((side === 1 ? circuit.left : circuit.right)[i] as number);
      const n = leftNormal(i);
      return [p[0] + n[0] * w, p[1] + n[1] * w];
    });
  const sides = [wall(1), wall(-1)] as const;
  const step = (i: number) =>
    Math.hypot(...([0, 1] as const).map((k) => at(line, i + 1)[k] - at(line, i)[k]));

  function integers(value: unknown): boolean {
    if (typeof value === "number") return Number.isInteger(value);
    if (value && typeof value === "object") return Object.values(value).every(integers);
    return true;
  }

  describe("its contents", () => {
    it("has the current format and fits the budget", () => {
      expect(map.format).toBe(MAP_FORMAT);
      expect(text.length).toBeLessThanOrEqual(600_000);
      expect(gzipSync(text).length).toBeLessThanOrEqual(220_000);
    });

    it("holds whole centimetres only", () => {
      const { origin, ...rest } = map;
      expect(origin).toEqual({ lat: 40.7068, lon: -74.0102 });
      expect(integers(rest)).toBe(true);
    });

    it("winds outlines and triangles the right way round", () => {
      for (const b of footprints) {
        expect(area(b.outer)).toBeGreaterThan(0);
        for (const hole of b.holes) expect(area(hole)).toBeLessThan(0);
      }
      for (const kind of SURFACE_KINDS)
        for (const t of triangles(kind)) expect(area(t)).toBeGreaterThan(0);
    });

    it("has no outline that crosses itself", () => {
      for (const ring of built) expect(selfCrossings(ring)).toEqual([]);
    });

    it("keeps road, kerb, paving, park and pier apart", () => {
      const kinds = ["road", "kerb", "paving", "park", "pier"] as const;
      const shapes = kinds.map((kind) => joined(triangles(kind)));
      for (const [i, a] of shapes.entries()) {
        for (const b of shapes.slice(i + 1)) {
          const smaller = Math.min(shapeArea(union(a)), shapeArea(union(b)));
          expect(overlap(a, b) / smaller).toBeLessThanOrEqual(0.001);
        }
      }
    });

    it("covers the land with surfaces and buildings", () => {
      const ground = (["road", "kerb", "paving", "park"] as const).flatMap(triangles);
      const covered = union(joined(ground), joined(built));
      expect(overlap(flatten(covered), [land]) / area(land)).toBeGreaterThan(0.99);
    });

    it("has no building on a road", () => {
      const road = joined(triangles("road"));
      const solid: Polygon[] = union(built);
      // Under one square metre in the whole map is rounding.
      expect(overlap(road, flatten(solid))).toBeLessThan(10_000);
    });

    it("closes the circuit with even steps, gentle enough corners and room to race", () => {
      const length = line.reduce((sum, _, i) => sum + step(i), 0);
      expect(length).toBeGreaterThan(expected.metres[0] * 100);
      expect(length).toBeLessThan(expected.metres[1] * 100);
      for (let i = 0; i < count; i++) {
        expect(step(i)).toBeGreaterThan(300);
        expect(step(i)).toBeLessThan(500);
        const [a, b, c] = [at(line, i - 1), at(line, i), at(line, i + 1)];
        const turn = Math.abs(
          Math.atan2(
            (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]),
            (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]),
          ),
        );
        expect(turn * 1300).toBeLessThanOrEqual((step(i - 1) + step(i)) / 2);
        expect(circuit.left[i]).toBeGreaterThanOrEqual(590);
        expect(circuit.right[i]).toBeGreaterThanOrEqual(590);
      }
    });

    it("keeps both walls clear of buildings and over ground", () => {
      for (const side of sides) {
        for (let i = 0; i < count; i++) {
          const [a, b] = [at(side, i), at(side, i + 1)];
          for (let k = 0; k < 4; k++) {
            const p: Pt = [a[0] + ((b[0] - a[0]) * k) / 4, a[1] + ((b[1] - a[1]) * k) / 4];
            expect(inBuilding(p)).toBe(false);
            expect(walls.distance(p, 100)).toBeGreaterThanOrEqual(30);
            expect(onGround(p)).toBe(true);
          }
        }
      }
    });

    it("has walls that cross neither themselves nor each other", () => {
      const [left, right] = sides;
      expect(selfCrossings(left)).toEqual([]);
      expect(selfCrossings(right)).toEqual([]);
      const crossing = left.some((a, i) =>
        right.some((c, j) => segmentsCross(a, at(left, i + 1), c, at(right, j + 1))),
      );
      expect(crossing).toBe(false);
    });

    it("describes every circuit sample", () => {
      for (const list of [circuit.left, circuit.right, circuit.shade, circuit.leftEdge])
        expect(list).toHaveLength(count);
      expect(circuit.rightEdge).toHaveLength(count);
      const kinds = new Set<number>(Object.values(EDGE));
      expect([...circuit.leftEdge, ...circuit.rightEdge].every((e) => kinds.has(e))).toBe(true);
      expect(new Set(circuit.shade)).toEqual(new Set([0, 1]));
    });

    it("runs its streets in order", () => {
      expect(circuit.streets.map((street) => street.name)).toEqual(expected.streets);
    });

    it("has checkpoints in driving order from the start line", () => {
      expect(circuit.checkpoints).toHaveLength(8);
      expect(circuit.checkpoints[0]).toBe(0);
      expect([...circuit.checkpoints].sort((a, b) => a - b)).toEqual(circuit.checkpoints);
      expect(new Set(circuit.checkpoints).size).toBe(8);
      expect(circuit.checkpoints.every((i) => i < count)).toBe(true);
    });

    it("finds each landmark once", () => {
      const found = map.buildings.flatMap((b) => (b.landmark ? [b.landmark] : []));
      expect(found.sort()).toEqual(Object.values(config.landmarks).sort());
    });

    it("keeps the raised highway and its pillars off the circuit", () => {
      const race = new SegmentGrid<number>();
      for (let i = 0; i < count; i++)
        race.add(
          at(line, i),
          at(line, i + 1),
          Math.max(circuit.left[i] ?? 0, circuit.right[i] ?? 0),
        );
      /** Distance beyond the wall of the nearest stretch of circuit. */
      const beyond = (p: Pt) => {
        let best = 3000;
        race.near(p, 3000, (a, b, width) => {
          const one = new SegmentGrid<null>();
          one.add(a, b, null);
          best = Math.min(best, one.distance(p, 5000) - width);
        });
        return best;
      };
      expect(map.decks.length).toBeGreaterThan(0);
      for (const deck of map.decks) {
        const path: Pt[] = [];
        for (let i = 0; i < deck.line.length; i += 3)
          path.push([deck.line[i] as number, -(deck.line[i + 2] as number)]);
        for (let i = 0; i + 1 < path.length; i++) {
          const [a, b] = [at(path, i), at(path, i + 1)];
          const parts = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 200);
          for (let k = 0; k <= parts; k++) {
            const p: Pt = [a[0] + ((b[0] - a[0]) * k) / parts, a[1] + ((b[1] - a[1]) * k) / parts];
            expect(beyond(p)).toBeGreaterThanOrEqual(deck.width / 2);
          }
        }
        for (const p of points(deck.pillars)) expect(beyond(p)).toBeGreaterThanOrEqual(150);
      }
    });
  });
});
