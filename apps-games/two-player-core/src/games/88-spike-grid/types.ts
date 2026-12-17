import type { PerSeat, Seat } from "../../match/seats";

export type Dir = "left" | "right" | "up" | "down";

/** A swipe: hop one tile. The direction is in the sender's own frame; the seat is the sender. */
export interface HopAction {
  readonly type: "hop";
  readonly dir: Dir;
}

export interface Tile {
  readonly col: number;
  readonly row: number;
}

export interface Hop extends Tile {
  /** Steps left before the hopper lands on this tile. */
  readonly left: number;
}

export interface Hopper extends Tile {
  /** The hop in flight: its start tile is `col, row`, its end tile is the hop's. */
  readonly hop: Hop | null;
  /** A swipe made during a hop, in the world frame; one slot. */
  readonly queued: Dir | null;
}

/** A line of spikes: a row or a column, thrusting from its start (left, top) or end (right, bottom). */
export interface Line {
  readonly axis: "row" | "col";
  readonly index: number;
  readonly from: "start" | "end";
}

export interface Wave {
  readonly id: number;
  /** The tick the telegraph appeared. */
  readonly start: number;
  readonly telegraph: number;
  readonly lines: readonly Line[];
  /** For each line, the tiles its spikes reach in order from the origin, up to the first stone. */
  readonly reach: readonly (readonly Tile[])[];
}

export type SpikeEvent = "hop" | "wave" | "thrust" | "hit";

export interface SpikeState {
  readonly tick: number;
  readonly stones: readonly Tile[];
  readonly hoppers: PerSeat<Hopper>;
  readonly waves: readonly Wave[];
  readonly nextWaveAt: number;
  readonly nextId: number;
  /** Waves that have finished in this round. */
  readonly survived: number;
  readonly hit: PerSeat<boolean>;
  readonly events: readonly SpikeEvent[];
}

export type WavePhase = "telegraph" | "thrust" | "hold";

export interface WaveView {
  readonly id: number;
  readonly phase: WavePhase;
  /** Steps until the phase ends. */
  readonly left: number;
  readonly lines: readonly Line[];
  /** Every tile the wave will hit (the unshielded ones), drawn as the danger tint. */
  readonly danger: readonly Tile[];
  /** The tiles the spikes have reached so far. */
  readonly lethal: readonly Tile[];
}

export interface HopperView extends Tile {
  readonly hop: Hop | null;
  readonly queued: Dir | null;
}

/** One seat's data in its own frame: its own start at the bottom, "up" toward the middle of the floor. */
export interface SpikeView {
  readonly you: Seat;
  readonly tick: number;
  readonly size: number;
  readonly stones: readonly Tile[];
  readonly own: HopperView;
  readonly rival: HopperView;
  readonly waves: readonly WaveView[];
  readonly survived: number;
  readonly events: readonly SpikeEvent[];
}
