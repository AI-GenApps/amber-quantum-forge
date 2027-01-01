import { rightOf, type Track } from "../track/track";
import { type Obstacle, wrap } from "./driver";
import { curvature, racingLine } from "./racingLine";
import { TRAFFIC_KINDS, type TrafficKind, type TrafficState } from "./types";

interface Shape {
  halfLength: number;
  halfWidth: number;
  mass: number;
  paints: number;
}

export const TRAFFIC_SHAPES: Record<TrafficKind, Shape> = {
  taxi: { halfLength: 2.3, halfWidth: 0.9, mass: 1400, paints: 1 },
  saloon: { halfLength: 2.3, halfWidth: 0.9, mass: 1400, paints: 4 },
  van: { halfLength: 2.6, halfWidth: 1, mass: 2000, paints: 3 },
  truck: { halfLength: 3.4, halfWidth: 1.15, mass: 3000, paints: 3 },
  bus: { halfLength: 5.25, halfWidth: 1.25, mass: 3000, paints: 1 },
};

const TURNS = ["taxi", "saloon", "van", "taxi", "truck", "saloon", "bus", "taxi", "van", "saloon"];
const LANE = 2.9;
/** Metres each keeps behind the next; never closer than `MIN_GAP`. */
const GAP = 60;
const MIN_GAP = 31;
const SLOW_CORNER = 32 / 3.6;
/** A bend tighter than this radius is taken slowly. */
const TIGHT = 1 / 40;
const AHEAD = 250;
const BEHIND = 150 + 40;
const HAZARD_SECONDS = 4;
const KNOCK = 3;

export interface Vehicle extends Obstacle {
  kind: TrafficKind;
  paint: number;
  mass: number;
  lane: number;
  cruise: number;
  /** Sideways speed from a knock, m/s to the right. */
  push: number;
  /** Angle of the nose right of the road, and its rate, from a knock. */
  yaw: number;
  yawRate: number;
  hazard: number;
  braking: boolean;
}

export class Traffic {
  readonly list: Vehicle[];
  private readonly tight: boolean[];

  constructor(
    private readonly track: Track,
    count: number,
    rng: () => number,
  ) {
    this.tight = curvature(track, racingLine(track, 0)).map((k) => k > TIGHT);
    const room = track.length - AHEAD - BEHIND;
    const spacing = room / Math.max(1, count);
    const first = Math.floor(rng() * TURNS.length);
    this.list = Array.from({ length: count }, (_, i) => {
      const turn = TURNS[(first + i) % TURNS.length] as string;
      const kind = TRAFFIC_KINDS.find((k) => k === turn) as TrafficKind;
      const shape = TRAFFIC_SHAPES[kind];
      const along = AHEAD + i * spacing + rng() * Math.max(0, spacing - GAP);
      const cruise = (47 + rng() * 5) / 3.6;
      const lane = i % 4 === 3 ? -LANE : LANE;
      return {
        kind,
        paint: Math.floor(rng() * shape.paints),
        halfLength: shape.halfLength,
        halfWidth: shape.halfWidth,
        mass: shape.mass,
        along,
        offset: this.inside(along, lane, shape.halfWidth),
        lane,
        speed: cruise,
        cruise,
        push: 0,
        yaw: 0,
        yawRate: 0,
        hazard: 0,
        braking: false,
        ghost: false,
      };
    });
  }

  /** Clear of both walls. */
  private inside(along: number, offset: number, halfWidth: number): number {
    const { index } = this.track.at(along);
    const left = (this.track.circuit.left[index] as number) / 100 - halfWidth - 0.3;
    const right = (this.track.circuit.right[index] as number) / 100 - halfWidth - 0.3;
    return Math.min(right, Math.max(-left, offset));
  }

  /** Drive on by one step. `racers` are the cars to stop behind. */
  step(racers: readonly Obstacle[], dt: number): void {
    const { list, track } = this;
    const length = track.length;
    for (const [i, v] of list.entries()) {
      const lead = list[(i + 1) % list.length] as Vehicle;
      const gap = lead === v ? length : (((lead.along - v.along) % length) + length) % length;
      const knocked = v.hazard > 0;
      let target = this.tight[track.at(v.along + v.speed).index] ? SLOW_CORNER : v.cruise;
      if (gap < GAP) target = Math.min(target, Math.max(0, lead.speed - (GAP - gap) * 0.15));
      let slowing = knocked ? 3 : 5;
      for (const car of racers) {
        if (car.ghost) continue;
        const edge = wrap(car.along - v.along, length) - car.halfLength - v.halfLength;
        if (edge < -1 || edge > 12 || car.speed >= v.speed) continue;
        if (Math.abs(car.offset - v.offset) > car.halfWidth + v.halfWidth + 0.2) continue;
        const behind = Math.max(0, car.speed) + Math.max(0, edge - 2) * 0.8;
        if (behind < target) {
          target = behind;
          slowing = 8;
        }
      }
      const before = v.speed;
      if (v.speed < target) v.speed = Math.min(target, v.speed + 3 * dt);
      else v.speed = Math.max(target, v.speed - slowing * dt);
      // However hard it was hit, it never runs up on the one ahead.
      const most = Math.sqrt(lead.speed * lead.speed + 2 * 12 * Math.max(0, gap - MIN_GAP - 3));
      if (gap < GAP) v.speed = Math.min(v.speed, most);
      v.braking = before - v.speed > dt;

      v.along = (v.along + v.speed * dt) % length;
      v.push *= 0.95;
      const back = 1.2 * dt;
      v.offset += v.push * dt + Math.min(back, Math.max(-back, v.lane - v.offset));
      v.offset = this.inside(v.along, v.offset, v.halfWidth);
      v.yawRate *= 0.9;
      v.yaw = Math.max(-0.5, Math.min(0.5, v.yaw + v.yawRate * dt));
      v.yaw -= Math.min(0.5 * dt, Math.max(-0.5 * dt, v.yaw));
      v.hazard = Math.max(0, v.hazard - dt);
    }
  }

  /** Where a vehicle stands and which way it points. */
  pose(v: Vehicle): { x: number; z: number; fx: number; fz: number } {
    const p = this.track.at(v.along);
    const a = this.track.direction(p.index);
    const b = this.track.direction(p.index + 1);
    const from = this.track.alongAt(p.index);
    const span = (this.track.alongAt(p.index + 1) - from + this.track.length) % this.track.length;
    const t = Math.min(1, Math.max(0, (v.along - from) / (span || 1)));
    const dx = a.x + (b.x - a.x) * t;
    const dz = a.z + (b.z - a.z) * t;
    const size = Math.sqrt(dx * dx + dz * dz) || 1;
    const r = rightOf(dx / size, dz / size);
    const nx = dx / size + r.x * v.yaw;
    const nz = dz / size + r.z * v.yaw;
    const n = Math.sqrt(nx * nx + nz * nz);
    return { x: p.x + r.x * v.offset, z: p.z + r.z * v.offset, fx: nx / n, fz: nz / n };
  }

  /** Take the place and speed a contact left it with. */
  knock(v: Vehicle, dx: number, dz: number, vx: number, vz: number, spin: number): void {
    const p = this.track.at(v.along);
    const r = rightOf(p.tx, p.tz);
    const speed = Math.max(0, vx * p.tx + vz * p.tz);
    const push = vx * r.x + vz * r.z;
    if (Math.abs(speed - v.speed) + Math.abs(push - v.push) > KNOCK) v.hazard = HAZARD_SECONDS;
    v.speed = speed;
    v.push = Math.max(-4, Math.min(4, push));
    v.yawRate -= spin;
    const length = this.track.length;
    v.along = (v.along + dx * p.tx + dz * p.tz + length) % length;
    v.offset = this.inside(v.along, v.offset + dx * r.x + dz * r.z, v.halfWidth);
  }

  /** After contacts: nothing is ever shoved up against the one ahead. */
  space(): void {
    const { list } = this;
    const { length } = this.track;
    if (list.length < 2) return;
    for (let i = list.length - 1; i >= 0; i--) {
      const v = list[i] as Vehicle;
      const lead = list[(i + 1) % list.length] as Vehicle;
      const gap = (((lead.along - v.along) % length) + length) % length;
      // A gap of most of a lap means it was pushed past the one ahead.
      if (gap >= MIN_GAP && gap < length - GAP) continue;
      v.along = (lead.along - MIN_GAP + length) % length;
      v.speed = Math.min(v.speed, lead.speed);
    }
  }

  states(): TrafficState[] {
    return this.list.map((v) => ({
      kind: v.kind,
      paint: v.paint,
      ...this.pose(v),
      speed: v.speed,
      braking: v.braking,
      hazard: v.hazard > 0,
    }));
  }
}
