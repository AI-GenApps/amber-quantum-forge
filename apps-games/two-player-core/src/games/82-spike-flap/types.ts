import type { PerSeat, Seat } from "../../match/seats";

/** The only action: flap. Legal while the seat's bird is alive. */
export interface FlapAction {
  readonly type: "flap";
}

/** Which strip a wave extends, in the seat's own upright frame. */
export type WaveSide = "top" | "bottom";

/** One spike wave. Both seats get the same list (same ids, sides, depths and start steps). */
export interface Wave {
  readonly id: number;
  readonly side: WaveSide;
  /** Depth in pt the strip reaches when fully extended. */
  readonly depth: number;
  /** Step the telegraph starts. */
  readonly start: number;
}

export interface Bird {
  /** Height in pt below the top of the sky (grows downwards). */
  readonly y: number;
  /** Vertical speed in pt/s, positive is down. */
  readonly vy: number;
  readonly alive: boolean;
  /** Step the bird went out, or null while it flies. */
  readonly diedAt: number | null;
  /** Step of the last flap, for the wing flick. */
  readonly flapAt: number | null;
}

export type FlapResult = Seat | "draw";

export interface SpikeState {
  readonly tick: number;
  readonly birds: PerSeat<Bird>;
  readonly waves: readonly Wave[];
  /** Set the step the round is decided. */
  readonly result: FlapResult | null;
}

/** What a seat sees: its own bird, the spikes it faces, the next waves and both survival times. */
export interface SpikeView {
  readonly you: Seat;
  readonly tick: number;
  readonly y: number;
  readonly vy: number;
  readonly alive: boolean;
  readonly flapAt: number | null;
  /** Current depth of the ceiling and floor spike strips in pt. */
  readonly ceiling: number;
  readonly floor: number;
  /** Waves still running plus the next three that have not started, in start order. */
  readonly waves: readonly Wave[];
  /** Steps survived by each seat so far (public). */
  readonly survival: PerSeat<number>;
  readonly result: FlapResult | null;
}
