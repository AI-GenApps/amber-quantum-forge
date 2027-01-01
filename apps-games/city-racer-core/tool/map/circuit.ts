/** The closed loop: a path through the street graph, smoothed, centred and given a width. */
import { EDGE, type EdgeKind } from "../../src/map/format";
import type { MapConfig } from "./config";
import {
  add,
  at,
  cross,
  dist,
  dot,
  leftOf,
  lineLength,
  M,
  type Pt,
  type Ring,
  type SegmentGrid,
  segmentDistance,
  selfCrossings,
  sub,
  unit,
} from "./geom";
import type { Way } from "./input";
import { isDrivable } from "./streets";

export interface Circuit {
  line: Ring;
  left: number[];
  right: number[];
  checkpoints: number[];
  streets: { from: number; name: string }[];
}

interface Leg {
  a: Pt;
  b: Pt;
  name: string;
}

const STEP = 4 * M;
const REACH = 30 * M;

/** Shortest path over the named drivable ways, joined where their points coincide. */
function route(ways: readonly Way[], config: MapConfig): Leg[] {
  const { streetNames, waypoints } = config.circuit;
  const graph = new Map<string, { at: Pt; next: { to: string; name: string }[] }>();
  const node = (p: Pt) => {
    const key = p.join(",");
    let found = graph.get(key);
    if (!found) {
      found = { at: p, next: [] };
      graph.set(key, found);
    }
    return { key, found };
  };
  for (const { tags, line } of ways) {
    const name = tags.name ?? "";
    if (!isDrivable(tags) || !streetNames.includes(name)) continue;
    for (let i = 0; i + 1 < line.length; i++) {
      const a = node(at(line, i));
      const b = node(at(line, i + 1));
      a.found.next.push({ to: b.key, name });
      b.found.next.push({ to: a.key, name });
    }
  }

  const nearest = ([x, n, name]: [number, number, string]): string => {
    let best = "";
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const [key, { at: p, next }] of graph) {
      const d = dist(p, [x * M, n * M]);
      if (d < bestDistance && next.some((e) => e.name === name)) {
        best = key;
        bestDistance = d;
      }
    }
    if (!best) throw new Error(`no point on ${name}`);
    return best;
  };

  const path = (from: string, to: string): Leg[] => {
    const cost = new Map([[from, 0]]);
    const back = new Map<string, { key: string; name: string }>();
    const open = new Set([from]);
    while (open.size > 0) {
      let key = "";
      for (const k of open) if (!key || (cost.get(k) ?? 0) < (cost.get(key) ?? 0)) key = k;
      if (key === to) break;
      open.delete(key);
      const here = graph.get(key);
      if (!here) continue;
      for (const edge of here.next) {
        const there = graph.get(edge.to);
        if (!there) continue;
        const total = (cost.get(key) ?? 0) + dist(here.at, there.at);
        if (total < (cost.get(edge.to) ?? Number.POSITIVE_INFINITY)) {
          cost.set(edge.to, total);
          back.set(edge.to, { key, name: edge.name });
          open.add(edge.to);
        }
      }
    }
    const legs: Leg[] = [];
    for (let key = to; key !== from; ) {
      const previous = back.get(key);
      const here = graph.get(key);
      const before = previous && graph.get(previous.key);
      if (!previous || !here || !before) throw new Error("the circuit streets do not connect");
      legs.unshift({ a: before.at, b: here.at, name: previous.name });
      key = previous.key;
    }
    return legs;
  };

  const stops = waypoints.map(nearest);
  return stops.slice(1).flatMap((to, i) => path(at(stops, i), to));
}

/** The same closed line with evenly spaced points. */
function resample(line: readonly Pt[]): Ring {
  const closed = [...line, at(line, 0)];
  const length = lineLength(closed);
  const count = Math.round(length / STEP);
  const out: Ring = [];
  let i = 0;
  let done = 0;
  for (let k = 0; k < count; k++) {
    const s = (k * length) / count;
    while (done + dist(at(closed, i), at(closed, i + 1)) < s) {
      done += dist(at(closed, i), at(closed, i + 1));
      i++;
    }
    const a = at(closed, i);
    const b = at(closed, i + 1);
    const span = dist(a, b) || 1;
    out.push(add(a, sub(b, a), (s - done) / span));
  }
  return out;
}

function smooth(line: Ring, sigma: number): Ring {
  const half = Math.ceil((3 * sigma) / STEP);
  const weights = Array.from({ length: 2 * half + 1 }, (_, i) =>
    Math.exp(-0.5 * (((i - half) * STEP) / sigma) ** 2),
  );
  const total = weights.reduce((a, b) => a + b, 0);
  return line.map((_, i) => {
    let p: Pt = [0, 0];
    for (const [k, w] of weights.entries()) p = add(p, at(line, i + k - half), w / total);
    return p;
  });
}

export const direction = (line: readonly Pt[], i: number): Pt =>
  unit(sub(at(line, i + 1), at(line, i - 1)));

/** Radius of the turn at a sample, from the change of heading over its two steps. */
function radiusAt(line: readonly Pt[], i: number): number {
  const a = sub(at(line, i), at(line, i - 1));
  const b = sub(at(line, i + 1), at(line, i));
  const angle = Math.abs(Math.atan2(cross(a, b), dot(a, b)));
  return angle === 0 ? Number.POSITIVE_INFINITY : (Math.hypot(...a) + Math.hypot(...b)) / 2 / angle;
}

/** Distance to the nearest wall on one side (1 left, -1 right) of a point heading `d`. */
function room(walls: SegmentGrid<unknown>, p: Pt, d: Pt, side: 1 | -1): number {
  let best = REACH;
  walls.near(p, REACH, (a, b) => {
    const ab = sub(b, a);
    const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / (dot(ab, ab) || 1)));
    const q = sub(add(a, ab, t), p);
    if (side * cross(d, q) >= 0) best = Math.min(best, Math.hypot(...q));
  });
  return best;
}

/** Moves the line toward the middle of the street where a wall is close. */
function centre(path: Ring, walls: SegmentGrid<unknown>, easing: number): Ring {
  let line = smooth(resample(path), 4 * M);
  for (let pass = 0; pass < 4; pass++) {
    const shift = line.map((p, i) => {
      const d = direction(line, i);
      const l = room(walls, p, d, 1);
      const r = room(walls, p, d, -1);
      return Math.min(l, r) < 9 * M ? Math.max(-3 * M, Math.min(3 * M, (l - r) / 2)) : 0;
    });
    const moved = line.map((p, i) => {
      let sum = 0;
      for (let j = -4; j <= 4; j++) sum += at(shift, i + j);
      return add(p, leftOf(direction(line, i)), (sum / 9) * 0.8);
    });
    line = resample(smooth(moved, (pass === 0 ? easing : 4) * M));
  }
  return nudge(line, walls);
}

/** Where one side is still short of room and the other has some to spare, eases the line over. */
function nudge(line: Ring, walls: SegmentGrid<unknown>): Ring {
  const wanted = 6.6 * M;
  const shift = line.map((p, i) => {
    const d = direction(line, i);
    const l = room(walls, p, d, 1);
    const r = room(walls, p, d, -1);
    if (l < wanted) return -Math.min(wanted - l, Math.max(0, r - wanted));
    return Math.min(Math.max(0, wanted - r), Math.max(0, l - wanted));
  });
  return line.map((p, i) => {
    let most = 0;
    // The largest nearby need, fading out over 16 m each way.
    for (let j = -4; j <= 4; j++) {
      const value = at(shift, i + j) * (1 - Math.abs(j) / 5);
      if (Math.abs(value) > Math.abs(most)) most = value;
    }
    return add(p, leftOf(direction(line, i)), most);
  });
}

export const wallLine = (line: readonly Pt[], widths: readonly number[], side: 1 | -1): Ring =>
  line.map((p, i) => add(p, leftOf(direction(line, i)), side * at(widths, i)));

function widths(line: Ring, walls: SegmentGrid<unknown>, side: 1 | -1): number[] {
  const limit = line.map((p, i) => {
    const cap = radiusAt(line, i) < 30 * M ? 9 * M : 7.5 * M;
    return Math.min(cap, room(walls, p, direction(line, i), side) - 0.6 * M);
  });
  const out = limit.map((value, i) => {
    let sum = 0;
    for (let j = -2; j <= 2; j++) sum += at(limit, i + j);
    return Math.min(value, sum / 5);
  });
  // Narrow the side where the wall would fold over itself on the inside of a corner.
  for (let pass = 0; pass < 20; pass++) {
    const folds = selfCrossings(wallLine(line, out, side));
    if (folds.length === 0) break;
    for (const [i, j] of folds) {
      const span = j - i < line.length / 2 ? [i, j] : [j, i + line.length];
      for (let k = at(span, 0); k <= at(span, 1) + 1; k++) {
        const index = k % line.length;
        out[index] = at(out, index) - 0.5 * M;
      }
    }
  }
  return out.map(Math.floor);
}

/** Street name per sample from the nearest leg, without short scraps at corners. */
function streetNames(line: Ring, legs: Leg[]): { from: number; name: string }[] {
  const names = line.map((p) => {
    let best = at(legs, 0);
    for (const leg of legs) {
      if (segmentDistance(p, leg.a, leg.b) < segmentDistance(p, best.a, best.b)) best = leg;
    }
    return best.name;
  });
  const runs: { from: number; name: string }[] = [];
  names.forEach((name, i) => {
    if (runs.at(-1)?.name !== name) runs.push({ from: i, name });
  });
  const kept = runs.filter(
    (run, i) => i === 0 || (runs[i + 1]?.from ?? line.length) - run.from > 4,
  );
  return kept.filter((run, i) => run.name !== kept[i - 1]?.name);
}

export function buildCircuit(
  ways: readonly Way[],
  walls: SegmentGrid<unknown>,
  config: MapConfig,
): Circuit {
  const legs = route(ways, config);
  const centred = centre(
    legs.map((leg) => leg.a),
    walls,
    config.circuit.easing ?? 11,
  );
  const start: Pt = [config.circuit.start[0] * M, config.circuit.start[1] * M];
  let first = 0;
  centred.forEach((p, i) => {
    if (dist(p, start) < dist(at(centred, first), start)) first = i;
  });
  const line: Ring = [...centred.slice(first), ...centred.slice(0, first)].map((p) => [
    Math.round(p[0]),
    Math.round(p[1]),
  ]);
  const step = lineLength([...line, at(line, 0)]) / line.length;
  return {
    line,
    left: widths(line, walls, 1),
    right: widths(line, walls, -1),
    checkpoints: config.circuit.checkpoints.map((d) => Math.round((d * M) / step) % line.length),
    streets: streetNames(line, legs),
  };
}

/** What stands along one wall: a building front, a race barrier or a low railing. */
export function edges(
  circuit: Circuit,
  side: 1 | -1,
  nearBuilding: (p: Pt, out: Pt) => boolean,
  openSide: (p: Pt) => boolean,
): EdgeKind[] {
  const widthsOnSide = side === 1 ? circuit.left : circuit.right;
  return wallLine(circuit.line, widthsOnSide, side).map((p, i) => {
    const out = leftOf(direction(circuit.line, i));
    const outward: Pt = [out[0] * side, out[1] * side];
    if (nearBuilding(p, outward)) return EDGE.building;
    return openSide(add(p, outward, 2 * M)) ? EDGE.railing : EDGE.barrier;
  });
}
