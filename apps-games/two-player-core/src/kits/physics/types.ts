import type { Rng, RngState } from "@web-games/kit";

/** Same shape as createRngFromState from @web-games/kit. */
export type RngRestore = (state: RngState) => Rng;

export type Shape =
  | { readonly type: "circle"; readonly r: number }
  /** Axis-aligned box centred on the body; half extents. Boxes never rotate. */
  | { readonly type: "aabb"; readonly hw: number; readonly hh: number }
  /** Segment from (ax, ay) to (bx, by) relative to the body position. Circles collide with it; it is thin. */
  | {
      readonly type: "segment";
      readonly ax: number;
      readonly ay: number;
      readonly bx: number;
      readonly by: number;
    };

/** static never moves, kinematic moves by its own velocity and pushes others, dynamic is simulated. */
export type BodyType = "static" | "kinematic" | "dynamic";

export interface Body {
  readonly id: number;
  /** Free text the game uses to tell bodies apart ("puck", "wall", "paddle-p1"). */
  readonly label: string;
  readonly type: BodyType;
  readonly shape: Shape;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** 1 / mass; 0 for static and kinematic bodies. */
  readonly invMass: number;
  readonly restitution: number;
  /** Coulomb coefficient for sliding contacts. */
  readonly friction: number;
  /** Linear drag: velocity is divided by (1 + damping * dt) each substep. */
  readonly damping: number;
  /** Sensors report overlaps but never collide. */
  readonly sensor: boolean;
  /** Collision filter: a pair collides when (a.group & b.mask) !== 0 and (b.group & a.mask) !== 0. */
  readonly group: number;
  readonly mask: number;
}

export interface ContactEvent {
  readonly kind: "hit" | "overlap";
  readonly a: number;
  readonly b: number;
  /** Normal impulse size for hits (a proxy for how hard the impact was); 0 for overlaps. */
  readonly impulse: number;
  /** Contact normal, pointing from a to b. For overlaps, a is always the sensor. */
  readonly nx: number;
  readonly ny: number;
}

export interface WorldOptions {
  /** Label for the run (kept for reports); the randomness itself comes from `rng`. */
  readonly seed: number | string;
  /** Seeded generator, injected so the kit stays free of runtime kit imports. Build it with createRng(seed). */
  readonly rng: Rng;
  /** Rebuilds a generator from a saved state. Needed only by cloneWorld; pass createRngFromState. */
  readonly restoreRng?: RngRestore;
  /** Fixed step in seconds. Default 1/60. */
  readonly dt?: number;
  /** Substeps per fixed step. Default 4. */
  readonly substeps?: number;
  readonly gravityX?: number;
  readonly gravityY?: number;
  /** Speeds are clamped to this. Default 5000 world units per second. */
  readonly maxSpeed?: number;
  /** Impacts slower than this do not bounce. Default 8 units per second. */
  readonly restThreshold?: number;
}

export interface World {
  readonly dt: number;
  readonly substeps: number;
  readonly gravityX: number;
  readonly gravityY: number;
  readonly maxSpeed: number;
  readonly restThreshold: number;
  readonly seed: number | string;
  /** Seeded generator; games use it for spawn jitter so a run is reproducible. */
  rng: Rng;
  readonly restoreRng: RngRestore | undefined;
  bodies: Body[];
  nextId: number;
  tick: number;
  /** Contacts that happened during the last step. Replaced on every step. */
  events: ContactEvent[];
}

export interface BodyOptions {
  readonly label?: string;
  readonly x?: number;
  readonly y?: number;
  readonly vx?: number;
  readonly vy?: number;
  /** Dynamic bodies only. Default 1. */
  readonly mass?: number;
  readonly restitution?: number;
  readonly friction?: number;
  readonly damping?: number;
  readonly sensor?: boolean;
  readonly group?: number;
  readonly mask?: number;
}

/** Plain-data copy of everything that decides the future of a world. Compare with toEqual. */
export interface WorldSnapshot {
  readonly tick: number;
  readonly nextId: number;
  readonly rng: readonly number[];
  readonly bodies: readonly Body[];
}
