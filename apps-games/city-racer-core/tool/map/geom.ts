/**
 * Plane geometry for the map tool. Points are [x, north] in centimetres, so a positive area means
 * anticlockwise seen from above with north up. `write.ts` turns north into z = -north.
 */
export type Pt = readonly [number, number];
export type Ring = Pt[];

/** Map units per metre. */
export const M = 100;

export const add = (a: Pt, b: Pt, k = 1): Pt => [a[0] + b[0] * k, a[1] + b[1] * k];
export const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];
export const dist = (a: Pt, b: Pt): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const cross = (a: Pt, b: Pt): number => a[0] * b[1] - a[1] * b[0];
export const dot = (a: Pt, b: Pt): number => a[0] * b[0] + a[1] * b[1];
export const round = (p: Pt): Pt => [Math.round(p[0]), Math.round(p[1])];

export function unit(a: Pt): Pt {
  const length = Math.hypot(a[0], a[1]) || 1;
  return [a[0] / length, a[1] / length];
}

/** The normal on the left of a direction of travel. */
export const leftOf = (d: Pt): Pt => [-d[1], d[0]];

export function at<T>(items: readonly T[], i: number): T {
  const item = items[((i % items.length) + items.length) % items.length];
  if (item === undefined) throw new Error("index into an empty list");
  return item;
}

export function area(ring: readonly Pt[]): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i++) sum += cross(at(ring, i), at(ring, i + 1));
  return sum / 2;
}

export function centroid(ring: readonly Pt[]): Pt {
  let x = 0;
  let n = 0;
  for (const p of ring) {
    x += p[0];
    n += p[1];
  }
  return [x / ring.length, n / ring.length];
}

export const oriented = (ring: Ring, anticlockwise: boolean): Ring =>
  area(ring) > 0 === anticlockwise ? ring : [...ring].reverse();

export function segmentDistance(p: Pt, a: Pt, b: Pt): number {
  const ab = sub(b, a);
  const length = dot(ab, ab);
  const t = length === 0 ? 0 : Math.max(0, Math.min(1, dot(sub(p, a), ab) / length));
  return dist(p, add(a, ab, t));
}

export function inRing(p: Pt, ring: readonly Pt[]): boolean {
  let inside = false;
  for (let i = 0; i < ring.length; i++) {
    const a = at(ring, i);
    const b = at(ring, i + 1);
    if (a[1] > p[1] !== b[1] > p[1]) {
      if (p[0] < a[0] + ((p[1] - a[1]) / (b[1] - a[1])) * (b[0] - a[0])) inside = !inside;
    }
  }
  return inside;
}

/** True when two segments cross at a point inside both. */
export function segmentsCross(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const ab = sub(b, a);
  const cd = sub(d, c);
  const s = cross(ab, sub(c, a)) * cross(ab, sub(d, a));
  const t = cross(cd, sub(a, c)) * cross(cd, sub(b, c));
  return s < 0 && t < 0;
}

/** Pairs of edge indices of a closed ring that cross each other. */
export function selfCrossings(ring: readonly Pt[]): [number, number][] {
  const found: [number, number][] = [];
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (segmentsCross(at(ring, i), at(ring, i + 1), at(ring, j), at(ring, j + 1)))
        found.push([i, j]);
    }
  }
  return found;
}

/** Douglas-Peucker on an open line. */
export function simplifyLine(line: readonly Pt[], tolerance: number): Pt[] {
  if (line.length <= 2) return [...line];
  const first = at(line, 0);
  const last = at(line, -1);
  let worst = 0;
  let index = 0;
  for (let i = 1; i < line.length - 1; i++) {
    const d = segmentDistance(at(line, i), first, last);
    if (d > worst) {
      worst = d;
      index = i;
    }
  }
  if (worst <= tolerance) return [first, last];
  return [
    ...simplifyLine(line.slice(0, index + 1), tolerance).slice(0, -1),
    ...simplifyLine(line.slice(index), tolerance),
  ];
}

/** Douglas-Peucker on a ring: split at the point farthest from the first. */
export function simplifyRing(ring: readonly Pt[], tolerance: number): Ring {
  if (ring.length <= 3) return [...ring];
  let far = 1;
  for (let i = 2; i < ring.length; i++) {
    if (dist(at(ring, i), at(ring, 0)) > dist(at(ring, far), at(ring, 0))) far = i;
  }
  const out = [
    ...simplifyLine(ring.slice(0, far + 1), tolerance).slice(0, -1),
    ...simplifyLine([...ring.slice(far), at(ring, 0)], tolerance).slice(0, -1),
  ];
  return out.length >= 3 ? out : [...ring];
}

/** Points every `step` along a line, with the direction there. */
export function walk(line: readonly Pt[], step: number, from = 0): { p: Pt; d: Pt; s: number }[] {
  const out: { p: Pt; d: Pt; s: number }[] = [];
  let next = from;
  let done = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const a = at(line, i);
    const b = at(line, i + 1);
    const length = dist(a, b);
    if (length === 0) continue;
    const d = unit(sub(b, a));
    while (next <= done + length) {
      out.push({ p: add(a, d, next - done), d, s: next });
      next += step;
    }
    done += length;
  }
  return out;
}

export const lineLength = (line: readonly Pt[]): number =>
  line.slice(1).reduce((sum, p, i) => sum + dist(at(line, i), p), 0);

/** The parts of a line inside an axis-aligned box. */
export function clipLine(line: readonly Pt[], min: Pt, max: Pt): Pt[][] {
  const parts: Pt[][] = [];
  let part: Pt[] = [];
  for (let i = 0; i + 1 < line.length; i++) {
    const a = at(line, i);
    const d = sub(at(line, i + 1), a);
    let t0 = 0;
    let t1 = 1;
    for (const axis of [0, 1] as const) {
      if (d[axis] === 0) {
        if (a[axis] < min[axis] || a[axis] > max[axis]) t1 = -1;
      } else {
        const u = (min[axis] - a[axis]) / d[axis];
        const v = (max[axis] - a[axis]) / d[axis];
        t0 = Math.max(t0, Math.min(u, v));
        t1 = Math.min(t1, Math.max(u, v));
      }
    }
    if (t0 > t1) continue;
    const start = round(add(a, d, t0));
    const end = round(add(a, d, t1));
    const last = part.at(-1);
    if (last && (last[0] !== start[0] || last[1] !== start[1])) {
      parts.push(part);
      part = [];
    }
    if (part.length === 0) part.push(start);
    part.push(end);
  }
  if (part.length > 0) parts.push(part);
  return parts;
}

/** Segments in square cells, for "what is near this point" questions. */
export class SegmentGrid<T> {
  private readonly cells = new Map<string, { a: Pt; b: Pt; item: T }[]>();

  constructor(private readonly size = 20 * M) {}

  add(a: Pt, b: Pt, item: T): void {
    const entry = { a, b, item };
    this.visit(a, b, 0, (key) => {
      const cell = this.cells.get(key);
      if (cell) cell.push(entry);
      else this.cells.set(key, [entry]);
    });
  }

  addRing(ring: readonly Pt[], item: T): void {
    for (let i = 0; i < ring.length; i++) this.add(at(ring, i), at(ring, i + 1), item);
  }

  /** Every segment that may be within `reach` of the point. May repeat a segment. */
  near(p: Pt, reach: number, use: (a: Pt, b: Pt, item: T) => void): void {
    this.visit(p, p, reach, (key) => {
      for (const e of this.cells.get(key) ?? []) use(e.a, e.b, e.item);
    });
  }

  distance(p: Pt, reach: number): number {
    let best = reach;
    this.near(p, reach, (a, b) => {
      best = Math.min(best, segmentDistance(p, a, b));
    });
    return best;
  }

  private visit(a: Pt, b: Pt, reach: number, use: (key: string) => void): void {
    const cell = (v: number) => Math.floor(v / this.size);
    for (let x = cell(Math.min(a[0], b[0]) - reach); x <= cell(Math.max(a[0], b[0]) + reach); x++) {
      for (let n = cell(Math.min(a[1], b[1]) - reach); n <= cell(Math.max(a[1], b[1]) + reach); n++)
        use(`${x},${n}`);
    }
  }
}
