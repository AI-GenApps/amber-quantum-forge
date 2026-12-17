import type { PerSeat, Seat } from "../../match/seats";

/**
 * `move` sets the hull's target velocity (stick, own frame), `aim` the turret direction (and
 * fires while its deflection is above 35%), `release` lets one stick go. A zero `aim` vector means
 * "no change and no fire". Vectors are clamped to length 1.
 */
export type TankAction =
  | { readonly type: "move"; readonly x: number; readonly y: number }
  | { readonly type: "aim"; readonly x: number; readonly y: number }
  | { readonly type: "release"; readonly stick: "move" | "aim" };

export type TankEvent = "fire" | "hit" | "spark";

export interface Tank {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly hp: number;
  /** Direction of the hull, radians in the world frame. */
  readonly hull: number;
  /** Direction of the barrel, radians in the world frame. */
  readonly turret: number;
  /** Steps until the next shell may be fired. */
  readonly reload: number;
  /** Steps of immunity left after a hit. */
  readonly immune: number;
  /** The move stick in the world frame, length at most 1. */
  readonly mx: number;
  readonly my: number;
  /** Where the aim stick points (radians, world frame) and whether it is held past 35%. */
  readonly aimAngle: number;
  readonly firing: boolean;
}

export interface Shell {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly owner: Seat;
  /** Range left in units. */
  readonly left: number;
}

export interface TankState {
  readonly tick: number;
  /** True in the one-stick fallback: only the move stick exists, the turret works alone. */
  readonly oneStick: boolean;
  readonly tanks: PerSeat<Tank>;
  readonly shells: readonly Shell[];
  readonly over: Seat | "draw" | null;
  readonly events: readonly TankEvent[];
}

export interface TankView {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly hp: number;
  readonly hull: number;
  readonly turret: number;
  readonly reload: number;
  readonly immune: number;
}

export interface ShellView {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly mine: boolean;
  readonly left: number;
}

/** One seat's data in its own frame: its tank starts at the bottom facing up, x grows to its right. */
export interface TankSeatView {
  readonly you: Seat;
  readonly tick: number;
  readonly oneStick: boolean;
  readonly own: TankView;
  readonly rival: TankView;
  readonly shells: readonly ShellView[];
  readonly ended: boolean;
  readonly events: readonly TankEvent[];
}
