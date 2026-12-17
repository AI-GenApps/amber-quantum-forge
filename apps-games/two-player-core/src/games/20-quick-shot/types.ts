import type { PerSeat, Seat } from "../../match/seats";

export interface Board {
  /** Never reused within one range. */
  readonly id: number;
  /** Row 0 (lowest) to 3. */
  readonly row: number;
  readonly x: number;
  /** Drift direction, 1 right or -1 left. */
  readonly dir: 1 | -1;
  readonly small: boolean;
}

/** One seat's shooting range. Both seats start with the same boards. */
export interface Range {
  readonly boards: readonly Board[];
  /** Steps at which hit boards come back. */
  readonly pending: readonly number[];
  /** Boards made so far; the next one is number `spawned` of the round's seeded list. */
  readonly spawned: number;
  /** 1: the sideways line sweeps; 2: the height line sweeps. */
  readonly stage: 1 | 2;
  /** The step the current sweep began; it starts at the left end or the bottom. */
  readonly stageStart: number;
  /** Where the sideways line was locked, in stage 2. */
  readonly lockedX: number | null;
  /** No lock is accepted before this step. */
  readonly recoveryUntil: number;
  /** The shot that was just fired, for the view's flash. */
  readonly lastShot: Shot | null;
}

export interface Shot {
  readonly x: number;
  readonly y: number;
  readonly tick: number;
  /** Id of the board hit, or null for a miss. */
  readonly hit: number | null;
}

export interface QuickState {
  readonly tick: number;
  /** Drawn from the round rng in `init`; fixes every board and respawn for both seats. */
  readonly plan: number;
  readonly firstSeat: Seat;
  readonly ranges: PerSeat<Range>;
  readonly points: PerSeat<number>;
  /** After the time guard with level points: the next point wins. */
  readonly suddenDeath: boolean;
  readonly winner: Seat | null;
}

export interface QuickAction {
  readonly type: "lock";
}

export interface QuickView {
  readonly you: Seat;
  readonly tick: number;
  readonly range: Range;
  /** Current position of the active line, in range points: x in stage 1, height in stage 2. */
  readonly marker: number;
  readonly points: PerSeat<number>;
  readonly suddenDeath: boolean;
  readonly winner: Seat | null;
}
