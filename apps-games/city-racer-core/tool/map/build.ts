/** Raw text of both sources in, finished map out. No clock, no randomness, no network. */
import { type CityMap, MAP_FORMAT, SURFACE_KINDS, type SurfaceKind } from "../../src/map/format";
import { buildBuildings } from "./buildings";
import { buildCircuit, edges, wallLine } from "./circuit";
import { type MapConfig, ORIGIN } from "./config";
import { add, at, inRing, M, type Pt, SegmentGrid, segmentDistance } from "./geom";
import { coastline, corridor, land, shore, surfaces } from "./ground";
import { readBuildings, readStreets } from "./input";
import { lamps, trees } from "./scatter";
import { shade } from "./shade";
import { flatten, mesh, union } from "./shapes";
import { buildDeck, buildStreets } from "./streets";
import { flat, flipMesh } from "./write";

export function buildMap(buildingsText: string, streetsText: string, config: MapConfig): CityMap {
  const { ways, date } = readStreets(streetsText);
  const [minX, minN, maxX, maxN] = config.bounds;
  const min: Pt = [minX * M, minN * M];
  const max: Pt = [maxX * M, maxN * M];

  const bridges = (config.circuit.footbridges ?? []).map(([x, n]): Pt => [x * M, n * M]);
  const standing = readBuildings(buildingsText).filter(
    (b) => !bridges.some((p) => inRing(p, b.outer)),
  );
  const buildings = buildBuildings(standing, config);
  const footprints = buildings.flatMap((b) => [b.outer, ...b.holes]);
  const walls = new SegmentGrid<null>();
  for (const ring of footprints) walls.addRing(ring, null);
  const inBuilding = (p: Pt) =>
    buildings.some((b) => inRing(p, b.outer) && !b.holes.some((h) => inRing(p, h)));

  const circuit = buildCircuit(ways, walls, config);
  const coast = coastline(ways);
  const ground = land(coast, min, max);
  const onLand = (p: Pt) => ground.some((g) => inRing(p, g.outer));
  const streets = buildStreets(ways, min, max);
  const ring = flatten(union(footprints));
  const layers = surfaces({
    ways,
    streets,
    land: ground,
    buildings: footprints,
    outlines: buildings.map((b) => b.outer),
    circuit,
    min,
    max,
  });
  layers.shade = shade(buildings, flatten(ground), ring);

  const shaded = (p: Pt) =>
    layers.shade.some((s) => inRing(p, s.outer) && !s.holes.some((h) => inRing(p, h)));
  const parks = layers.park;
  const beside = (p: Pt, out: Pt) =>
    [0.25, 0.75, 1.25, 1.75, 2.5].some((d) => inBuilding(add(p, out, d * M))) ||
    walls.distance(p, 3 * M) <= 1 * M;
  const open = (p: Pt) => !onLand(p) || parks.some((g) => inRing(p, g.outer));
  const leftEdge = edges(circuit, 1, beside, open);
  const rightEdge = edges(circuit, -1, beside, open);

  const leftWall = wallLine(circuit.line, circuit.left, 1);
  const rightWall = wallLine(circuit.line, circuit.right, -1);
  /** Metres of room left between a point and the outside of the corridor, negative inside. */
  const outsideTrack = (p: Pt): number => {
    let best = Number.POSITIVE_INFINITY;
    let width = 0;
    for (let i = 0; i < circuit.line.length; i++) {
      const d = segmentDistance(p, at(circuit.line, i), at(circuit.line, i + 1));
      if (d < best) {
        best = d;
        width = Math.max(at(circuit.left, i), at(circuit.right, i));
      }
    }
    return (best - width) / M;
  };
  const decks = buildDeck(
    ways,
    circuit,
    config,
    min,
    max,
    (p) => outsideTrack(p) >= 1.5 && onLand(p) && !inBuilding(p) && walls.distance(p, M) >= M,
    (p, reach) => inBuilding(p) || walls.distance(p, reach) < reach,
  );

  const meshes = Object.fromEntries(
    SURFACE_KINDS.map((kind) => [kind, flipMesh(mesh(layers[kind]))]),
  ) as Record<SurfaceKind, ReturnType<typeof mesh>>;

  return {
    format: MAP_FORMAT,
    id: config.id,
    title: config.title,
    sources: [
      {
        name: "OpenStreetMap contributors",
        url: "https://www.openstreetmap.org/copyright",
        licence: "Open Database License 1.0",
        date,
      },
      {
        name: "NYC Open Data, Building Footprints (City of New York, OTI)",
        url: "https://data.cityofnewyork.us/d/5zhs-2jue",
        licence: "NYC Open Data terms of use",
        date,
      },
    ],
    origin: ORIGIN,
    bounds: [minX * M, -maxN * M, maxX * M, -minN * M],
    buildings: buildings.map((b) => ({
      ring: flat(b.outer),
      ...(b.holes.length > 0 ? { holes: b.holes.map(flat) } : {}),
      roof: b.roof,
      height: b.height,
      style: b.style,
      ...(b.landmark ? { landmark: b.landmark } : {}),
    })),
    surfaces: meshes,
    shore: shore(coast, min, max).map(flat),
    streets: streets.map((s) => ({ name: s.name, width: s.width, line: flat(s.line) })),
    decks: decks.map((d) => ({
      name: d.name,
      width: d.width,
      line: d.line.flatMap(({ p, height }) => [p[0], height, 0 - p[1]]),
      pillars: flat(d.pillars),
    })),
    trees: trees({
      park: layers.park,
      paving: layers.paving,
      streets,
      walls,
      corridor: corridor(circuit),
    }).flatMap(({ p, size }) => [p[0], 0 - p[1], size]),
    lamps: flat(lamps(circuit, leftEdge, rightEdge, (p) => onLand(p) && !inBuilding(p))),
    circuit: {
      id: config.circuit.id,
      name: config.circuit.name,
      line: flat(circuit.line),
      left: circuit.left,
      right: circuit.right,
      leftEdge,
      rightEdge,
      shade: circuit.line.map((p, i) => {
        const points = [p, at(leftWall, i), at(rightWall, i)];
        return points.filter(shaded).length >= 2 || shaded(p) ? 1 : 0;
      }),
      checkpoints: circuit.checkpoints,
      streets: circuit.streets,
    },
  };
}
