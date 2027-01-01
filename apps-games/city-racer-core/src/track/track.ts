import { CM, type MapCircuit } from "../map/format";

/** How far either side of the last sample to look before searching the whole circuit. */
const NEAR = 20;
const LOST_METRES = 30;

export interface Point {
  x: number;
  z: number;
}

export interface TrackPosition {
  /** Sample at the start of the nearest segment. */
  index: number;
  /** Metres from the start line. */
  along: number;
  /** Metres from the racing line, positive to the driver's right. */
  offset: number;
  /** Distance to the wall on each side here. */
  left: number;
  right: number;
  /** Unit direction of travel. */
  tx: number;
  tz: number;
}

/** The driver's right for a direction of travel (x east, z south). */
export function rightOf(dx: number, dz: number): Point {
  return { x: -dz, z: dx };
}

/** The circuit in metres. */
export class Track {
  readonly count: number;
  readonly length: number;
  private readonly xs: number[] = [];
  private readonly zs: number[] = [];
  private readonly starts: number[] = [];
  private readonly lefts: number[];
  private readonly rights: number[];

  constructor(readonly circuit: MapCircuit) {
    this.count = circuit.line.length / 2;
    for (let i = 0; i < this.count; i++) {
      this.xs.push((circuit.line[i * 2] ?? 0) * CM);
      this.zs.push((circuit.line[i * 2 + 1] ?? 0) * CM);
    }
    this.lefts = circuit.left.map((v) => v * CM);
    this.rights = circuit.right.map((v) => v * CM);
    let total = 0;
    for (let i = 0; i < this.count; i++) {
      this.starts.push(total);
      total += this.segmentLength(i);
    }
    this.length = total;
  }

  wrapIndex(i: number): number {
    return ((i % this.count) + this.count) % this.count;
  }

  point(i: number): Point {
    const k = this.wrapIndex(i);
    return { x: this.xs[k] as number, z: this.zs[k] as number };
  }

  alongAt(i: number): number {
    return this.starts[this.wrapIndex(i)] as number;
  }

  private segmentLength(i: number): number {
    const a = this.point(i);
    const b = this.point(i + 1);
    return Math.sqrt((b.x - a.x) ** 2 + (b.z - a.z) ** 2);
  }

  /** Unit direction of travel at a sample, over the samples either side of it. */
  direction(i: number): Point {
    const a = this.point(i - 1);
    const b = this.point(i + 1);
    const len = Math.sqrt((b.x - a.x) ** 2 + (b.z - a.z) ** 2) || 1;
    return { x: (b.x - a.x) / len, z: (b.z - a.z) / len };
  }

  /** Where a wall stands beside a sample. `side` is 1 for the right, -1 for the left. */
  wallPoint(i: number, side: 1 | -1): Point {
    const k = this.wrapIndex(i);
    const p = this.point(k);
    const d = this.direction(k);
    const r = rightOf(d.x, d.z);
    const width = (side === 1 ? this.rights[k] : this.lefts[k]) as number;
    return { x: p.x + r.x * side * width, z: p.z + r.z * side * width };
  }

  /** The point `along` metres round the lap, and the direction there. */
  at(along: number): { x: number; z: number; tx: number; tz: number; index: number } {
    const s = ((along % this.length) + this.length) % this.length;
    let lo = 0;
    let hi = this.count - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if ((this.starts[mid] as number) <= s) lo = mid;
      else hi = mid - 1;
    }
    const a = this.point(lo);
    const b = this.point(lo + 1);
    const len = this.segmentLength(lo) || 1;
    const t = (s - (this.starts[lo] as number)) / len;
    return {
      x: a.x + (b.x - a.x) * t,
      z: a.z + (b.z - a.z) * t,
      tx: (b.x - a.x) / len,
      tz: (b.z - a.z) / len,
      index: lo,
    };
  }

  /** The nearest place on the line. Pass the last index to stay on the same stretch of road. */
  locate(x: number, z: number, hint?: number): TrackPosition {
    if (hint !== undefined) {
      const near = this.search(x, z, hint - NEAR, hint + NEAR);
      if (near.distance <= LOST_METRES) return near.position;
    }
    return this.search(x, z, 0, this.count - 1).position;
  }

  private search(x: number, z: number, from: number, to: number) {
    let best = Number.POSITIVE_INFINITY;
    let bestIndex = 0;
    let bestT = 0;
    for (let i = from; i <= to; i++) {
      const a = this.point(i);
      const b = this.point(i + 1);
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len2 = dx * dx + dz * dz || 1;
      const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / len2));
      const d2 = (x - a.x - dx * t) ** 2 + (z - a.z - dz * t) ** 2;
      if (d2 < best) {
        best = d2;
        bestIndex = this.wrapIndex(i);
        bestT = t;
      }
    }
    const i = bestIndex;
    const j = this.wrapIndex(i + 1);
    const a = this.point(i);
    const b = this.point(j);
    const len = this.segmentLength(i) || 1;
    const tx = (b.x - a.x) / len;
    const tz = (b.z - a.z) / len;
    const r = rightOf(tx, tz);
    const mix = (v: number[]) => (v[i] as number) * (1 - bestT) + (v[j] as number) * bestT;
    const position: TrackPosition = {
      index: i,
      along: (this.starts[i] as number) + len * bestT,
      offset: (x - a.x) * r.x + (z - a.z) * r.z,
      left: mix(this.lefts),
      right: mix(this.rights),
      tx,
      tz,
    };
    return { distance: Math.sqrt(best), position };
  }
}
