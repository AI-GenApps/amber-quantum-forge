import { type CarInput, type CarState, rotateVec } from "@city-drive/core";
import { RACER } from "../car/spec";
import { rightOf, type Track, type TrackPosition } from "../track/track";
import type { Profile } from "./levels";
import { curvature, racingLine, speedLimits } from "./racingLine";

/** A vehicle on the road as a driver sees it. */
export interface Obstacle {
  along: number;
  offset: number;
  /** m/s along the road. */
  speed: number;
  halfLength: number;
  halfWidth: number;
  /** Touches nothing, so nobody needs to avoid it. */
  ghost: boolean;
}

const GRAVITY = 9.81;
const FORWARD = { x: 0, y: 0, z: 1 };
const WHEELBASE =
  Math.max(...RACER.wheels.map((w) => w.position.z)) -
  Math.min(...RACER.wheels.map((w) => w.position.z));

export const HALF_LENGTH = 2.15;
export const HALF_WIDTH = 0.9;
/** Room wanted beside another vehicle. */
const ROOM = 0.55;
/** Metres a lane keeps from a wall. */
const WALL = 2;
/** How fast the car moves across the road, m/s. */
const SHIFT = 4.5;
const LANES = 9;
const BRAKE = 9;
const DAMPING = 1.5;

/** Held under 8 km/h this long (s), it backs out for a moment. */
const STALL = { kmh: 8, after: 1.5, back: 1.1 };
const MISTAKE = { within: 80, beside: 6, wide: 1, lift: 0.5, late: 6, lateMore: 6 };

interface Mistake {
  kind: "late" | "wide" | "lift";
  /** Sample of the corner it is made before. */
  corner: number;
  metres: number;
  seconds: number;
}

/** Steers and paces one car: a point up the road, a speed for the corners and a clear lane. */
export class Driver {
  /** Metres right of the racing line. */
  private bias = 0;
  private readonly line: number[];
  private readonly limits: number[];
  private readonly corners: { index: number; outside: number }[];
  private mistake: Mistake | undefined;
  private wait = 0;
  private stalled = 0;
  private backing = 0;

  constructor(
    private readonly track: Track,
    readonly profile: Profile,
    private readonly rng: () => number,
    /** Seconds between mistakes, about; none without it. */
    private readonly mistakeEvery?: number,
  ) {
    this.line = racingLine(track, profile.line);
    this.limits = speedLimits(track, this.line, profile.corner, profile.braking, profile.top);
    this.corners = findCorners(track, this.line, this.limits, profile.top);
    if (mistakeEvery) this.wait = mistakeEvery * (0.5 + rng());
  }

  reset(): void {
    this.bias = 0;
    this.mistake = undefined;
    this.stalled = 0;
    this.backing = 0;
  }

  private lineAt(along: number): number {
    const p = this.track.at(along);
    const a = this.line[p.index] as number;
    const b = this.line[(p.index + 1) % this.track.count] as number;
    const from = this.track.alongAt(p.index);
    const span = (this.track.alongAt(p.index + 1) - from + this.track.length) % this.track.length;
    const into = (along - from + 2 * this.track.length) % this.track.length;
    return a + (b - a) * Math.min(1, into / (span || 1));
  }

  /** `pace` scales the speed asked for. `others` must not include this car. */
  drive(
    state: CarState,
    position: TrackPosition,
    others: readonly Obstacle[],
    pace: number,
    dt: number,
  ): CarInput {
    if (state.speedKmh < STALL.kmh) {
      const before = this.stalled;
      this.stalled += dt;
      if (before < STALL.after && this.stalled >= STALL.after) this.backing = STALL.back;
    } else this.stalled = 0;
    if (this.backing > 0) {
      this.backing -= dt;
      // Still held after this, it tries again.
      if (this.backing <= 0) this.stalled = 0;
      return backOut(state, position);
    }
    const { track } = this;
    const length = track.length;
    const speed = state.speedKmh / 3.6;
    const ahead = Math.max(0, speed);
    const aim = position.along + 6 + ahead * 0.3;
    const at = track.at(aim);
    const want = this.lineAt(aim);
    const lo = -Math.max(0, (track.circuit.left[at.index] as number) / 100 - WALL);
    const hi = Math.max(0, (track.circuit.right[at.index] as number) / 100 - WALL);
    const within = (o: number) => Math.min(hi, Math.max(lo, o));
    const now = within(want + this.bias);

    const near = others.filter((other) => {
      if (other.ghost) return false;
      const gap = wrap(other.along - position.along, length);
      return gap > -12 && gap < 180;
    });

    // The racing line moves across the road, so ask where it will be when it gets there.
    const meets = near.map((other) =>
      within(this.lineAt(position.along + Math.max(0, wrap(other.along - position.along, length)))),
    );
    let best = Number.POSITIVE_INFINITY;
    let lane = within(want);
    let onLine = true;
    let cap = Number.POSITIVE_INFINITY;
    for (let n = -1; n < LANES; n++) {
      const o = n < 0 ? within(want) : lo + ((hi - lo) * n) / (LANES - 1);
      let cost = Math.abs(o - want) * 0.5 + Math.abs(o - now) * 0.35;
      let limit = Number.POSITIVE_INFINITY;
      for (const [k, other] of near.entries()) {
        const gap = wrap(other.along - position.along, length);
        const there = n < 0 ? (meets[k] as number) : o;
        const room = other.halfWidth + HALF_WIDTH + ROOM - Math.abs(there - other.offset);
        const edge = gap - other.halfLength - HALF_LENGTH;
        // Far enough to see it in time to stop, at speed.
        const closing = Math.max(0, ahead - other.speed);
        const reach = Math.max(8, closing * 2.4 + 6, (closing * closing) / 14);
        if (room <= 0 || gap < -(other.halfLength + HALF_LENGTH) || edge > reach) continue;
        if (edge < 0.5) {
          // Beside it: only moving toward it costs.
          if ((other.offset - position.offset) * (o - position.offset) > 0) cost += 30 * room;
        } else {
          cost += 20 + (30 * room) / (1 + edge * 0.05);
          limit = Math.min(limit, followSpeed(other.speed, edge));
        }
      }
      if (cost < best) {
        best = cost;
        lane = o;
        onLine = n < 0;
        cap = limit;
      }
    }
    // Whatever is still straight ahead, on the way to that lane.
    for (const [k, other] of near.entries()) {
      const edge = wrap(other.along - position.along, length) - other.halfLength - HALF_LENGTH;
      const clear = other.halfWidth + HALF_WIDTH + 0.1 - Math.abs(position.offset - other.offset);
      if (edge <= -0.5 || clear <= 0) continue;
      // No braking for it if the lane it is heading for clears it in time.
      const there = onLine ? (meets[k] as number) : lane;
      const moving = Math.abs(there - other.offset) >= other.halfWidth + HALF_WIDTH;
      if (moving && edge > Math.max(0, ahead - other.speed) * (clear / SHIFT) * 2 + 8) continue;
      cap = Math.min(cap, followSpeed(other.speed, edge));
    }

    const step = SHIFT * dt;
    this.bias += Math.min(step, Math.max(-step, lane - want - this.bias));

    const slip = this.errs(position, others, dt);
    const offset = within(want + this.bias + (slip?.kind === "wide" ? slip.metres : 0));
    const r = rightOf(at.tx, at.tz);
    const dx = at.x + r.x * offset - state.position.x;
    const dz = at.z + r.z * offset - state.position.z;

    const nose = rotateVec(state.rotation, FORWARD);
    const size = Math.sqrt(nose.x * nose.x + nose.z * nose.z) || 1;
    const right = rightOf(nose.x / size, nose.z / size);
    const angle = (2 * (dx * right.x + dz * right.z) * WHEELBASE) / (dx * dx + dz * dz || 1);
    const grip = (WHEELBASE * RACER.maxLateralG * GRAVITY) / Math.max(ahead * ahead, 1);
    const lock = Math.min(RACER.maxSteerAngle, Math.max(RACER.highSpeedSteerAngle, grip));
    // Damped by how much faster it already turns than asked, or it weaves at speed.
    const excess = state.yawRate + (ahead * angle) / WHEELBASE;
    const damping = DAMPING * Math.min(1, ahead / 40);
    const steer = Math.min(1, Math.max(-1, angle / lock + damping * excess));

    const late = slip?.kind === "late" ? slip.metres : 0;
    const look = track.at(position.along + ahead * 0.25 - late).index;
    const off = Math.max(
      Math.abs(offset - want),
      Math.abs(position.offset - this.lineAt(position.along)),
    );
    const wanted = Math.min(
      cap,
      (this.limits[look] as number) * pace * (1 - Math.min(0.12, off * 0.03)),
    );
    let throttle = ahead < wanted - 1 ? 1 : ahead > wanted + 1 ? -1 : 0.3;
    // Brake to a stop, never on into reverse.
    if (wanted < 1 && ahead < 1) throttle = 0;
    if (slip?.kind === "lift") throttle = 0;
    return { throttle, steer, handbrake: false };
  }

  private errs(
    position: TrackPosition,
    others: readonly Obstacle[],
    dt: number,
  ): Mistake | undefined {
    if (!this.mistakeEvery) return undefined;
    const { track } = this;
    if (this.mistake) {
      const left = wrap(track.alongAt(this.mistake.corner) - position.along, track.length);
      if (this.mistake.kind === "lift") this.mistake.seconds -= dt;
      if (left < 0 || left > MISTAKE.within + 5 || this.mistake.seconds <= 0) {
        this.mistake = undefined;
        this.wait = this.mistakeEvery * (0.5 + this.rng());
      }
      return this.mistake;
    }
    this.wait -= dt;
    if (this.wait > 0) return undefined;
    const corner = this.corners.find((c) => {
      const left = wrap(track.alongAt(c.index) - position.along, track.length);
      return left > 20 && left < MISTAKE.within;
    });
    const crowded = others.some(
      (o) => !o.ghost && Math.abs(wrap(o.along - position.along, track.length)) < MISTAKE.beside,
    );
    if (!corner || crowded) return undefined;
    const kind = (["late", "wide", "lift"] as const)[Math.floor(this.rng() * 3)] ?? "lift";
    const metres =
      kind === "late"
        ? MISTAKE.late + this.rng() * MISTAKE.lateMore
        : MISTAKE.wide * corner.outside;
    this.mistake = { kind, corner: corner.index, metres, seconds: MISTAKE.lift };
    return this.mistake;
  }
}

/** Reverse, swinging the nose toward the road and off the near wall. */
function backOut(state: CarState, position: TrackPosition): CarInput {
  const nose = rotateVec(state.rotation, FORWARD);
  const { tx, tz, offset } = position;
  const toRight = nose.x * tz - nose.z * tx - (offset > 0 ? 0.3 : -0.3);
  return { throttle: -1, steer: toRight > 0 ? -1 : 1, handbrake: false };
}

/** The shortest way round the lap from one place to another, ahead positive. */
export function wrap(metres: number, length: number): number {
  const m = ((metres % length) + length) % length;
  return m > length / 2 ? m - length : m;
}

/** Fast enough to close up to 2 m behind something, and no faster. */
function followSpeed(speed: number, edge: number): number {
  return Math.sqrt(Math.max(0, speed) ** 2 + 2 * BRAKE * Math.max(0, edge - 2));
}

/** Where the line is slowest, and which side of the road is the outside there. */
function findCorners(track: Track, line: number[], limits: number[], top: number) {
  const bend = curvature(track, line);
  const n = track.count;
  const corners: { index: number; outside: number }[] = [];
  for (let i = 0; i < n; i++) {
    const own = limits[i] as number;
    if (own > top * 0.85 || (bend[i] as number) < 0.01) continue;
    if (own >= (limits[(i - 1 + n) % n] as number) || own > (limits[(i + 1) % n] as number))
      continue;
    const a = track.direction(i - 3);
    const b = track.direction(i + 3);
    // Positive is a right-hander, whose outside is the left.
    const turn = a.x * b.z - a.z * b.x;
    corners.push({ index: i, outside: turn > 0 ? -1 : 1 });
  }
  return corners;
}
