import type { PerSeat, Seat } from "../../match/seats";

/** The only input: a tap. It casts in the aim phase and pulls the line while a fish is hooked. */
export interface TapAction {
  readonly type: "tap";
}

export interface Fish {
  readonly id: number;
  /** Position in the pond frame: x across (positive is the seat's right), y down from the seat's edge. */
  readonly x: number;
  readonly y: number;
  /** Velocity in pt per second, along x. */
  readonly vx: number;
  readonly big: boolean;
}

export interface Jelly {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
}

export type HookPhase = "aim" | "flying" | "reel" | "return" | "locked";

/** A fish on the line. */
export interface Catch {
  readonly big: boolean;
  /** Taps needed to land it: 8 for a small fish, 16 for a big one. */
  readonly need: number;
  readonly pulls: number;
  /** How far out the line was when the fish was hooked. */
  readonly from: number;
}

export interface Hook {
  readonly phase: HookPhase;
  /** The cast angle in radians from straight into the pond, fixed at the tap. */
  readonly angle: number;
  /** Distance of the hook from the seat's edge along the line, in pt. */
  readonly r: number;
  /** The step the lockout after a zap ends. */
  readonly lockUntil: number;
  readonly caught: Catch | null;
}

export interface Pond {
  readonly fish: readonly Fish[];
  readonly jelly: readonly Jelly[];
  /** Steps at which a replacement fish swims in, one per fish that left or was landed. */
  readonly respawns: readonly number[];
  /** Fish made so far in this pond (the next fish id and the next draw of the school). */
  readonly made: number;
  readonly hook: Hook;
}

export interface Angler {
  readonly pond: Pond;
  readonly points: number;
  /** The step of the last accepted tap; at most 30 taps a second. */
  readonly lastTap: number;
}

export interface ReelState {
  readonly tick: number;
  /** Seeds the school and the swing phase; the same for both ponds. */
  readonly base: number;
  /** Steps added to the clock of the aim swing. */
  readonly swing: number;
  readonly seats: PerSeat<Angler>;
  readonly result: Seat | "draw" | null;
}

export interface HookView {
  readonly phase: HookPhase;
  /** The swing angle now in the aim phase, else the angle of the cast line. */
  readonly angle: number;
  readonly r: number;
  /** Hook position in the pond frame. */
  readonly x: number;
  readonly y: number;
  /** Reel progress of a fish on the line, else null. */
  readonly reel: { readonly big: boolean; readonly pulls: number; readonly need: number } | null;
  /** Steps left of a zap lockout. */
  readonly lockLeft: number;
}

/** What one seat sees: its own pond and both seats' points. */
export interface ReelView {
  readonly you: Seat;
  readonly tick: number;
  readonly points: PerSeat<number>;
  /** True when a tap from this seat is accepted now. */
  readonly ready: boolean;
  readonly swing: number;
  readonly fish: readonly Fish[];
  readonly jelly: readonly Jelly[];
  readonly hook: HookView;
  readonly result: Seat | "draw" | null;
}
