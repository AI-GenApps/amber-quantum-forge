import type { PerSeat, Seat } from "../../match/seats";

/** 0 is the seat's own left pad, 1 its right pad. */
export type Lane = 0 | 1;

/** How a tap or a note ended. "late" is a tap on a note that was already counted as a miss. */
export type Judgement = "perfect" | "good" | "early" | "late" | "miss" | "wrong";

/** One note of the shared chart. `at` is the step it must be tapped on. */
export interface BeatNote {
  readonly id: number;
  readonly lane: Lane;
  readonly at: number;
}

/** The only action: tap a pad. */
export interface TapAction {
  readonly type: "tap";
  readonly lane: Lane;
}

/** The latest judgement on a pad, for the flash. */
export interface Flash {
  readonly judgement: Judgement;
  readonly tick: number;
}

export interface SeatState {
  readonly points: number;
  /** Perfects in a row (art only). */
  readonly streak: number;
  /** Per note id: its judgement, or null while it is still to come. */
  readonly judged: readonly (Judgement | null)[];
  /** Per lane: first step the pad accepts a tap again after a wrong tap. */
  readonly lockUntil: readonly [number, number];
  readonly flash: readonly [Flash | null, Flash | null];
}

export type BeatResult = Seat | "draw";

export interface BeatState {
  readonly tick: number;
  /** The chart both seats play. */
  readonly chart: readonly BeatNote[];
  /** Step the song is over. */
  readonly endTick: number;
  readonly seats: PerSeat<SeatState>;
  readonly result: BeatResult | null;
}

/** A note on a seat's lanes; `eta` is the steps until it must be tapped. */
export interface ViewNote {
  readonly id: number;
  readonly lane: Lane;
  readonly at: number;
  readonly eta: number;
}

export interface LaneView {
  /** Steps the pad stays dead after a wrong tap, 0 when it takes taps. */
  readonly lockedFor: number;
  readonly flash: Flash | null;
}

/** What a seat sees: its own approaching notes and pads, and both seats' points. */
export interface BeatView {
  readonly you: Seat;
  readonly tick: number;
  readonly endTick: number;
  readonly notes: readonly ViewNote[];
  readonly lanes: readonly [LaneView, LaneView];
  readonly streak: number;
  readonly points: PerSeat<number>;
  readonly result: BeatResult | null;
}
