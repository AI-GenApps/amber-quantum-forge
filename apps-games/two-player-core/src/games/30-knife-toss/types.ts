import type { PerSeat, Seat } from "../../match/seats";

/** A blade stuck in the log. `angle` is on the log (it turns with it); owner null is an obstacle. */
export interface Blade {
  readonly angle: number;
  readonly owner: Seat | null;
}

/** A thrown blade still in the air; it lands at step `lands`. */
export interface Flying {
  readonly seat: Seat;
  readonly lands: number;
}

export interface KnifeState {
  readonly tick: number;
  /** Drawn from the round rng in `init`; fixes every log and every flip, whatever the players do. */
  readonly plan: number;
  readonly firstSeat: Seat;
  /** World angle of the log, 0 to 360. */
  readonly angle: number;
  /** Turning direction, 1 or -1. */
  readonly heading: 1 | -1;
  readonly flipIndex: number;
  /** Step at which the next flip starts easing. */
  readonly flipAt: number;
  /** Step at which the current flip started, or null when the log turns steadily. */
  readonly easeStart: number | null;
  /** Number of logs split so far. */
  readonly stage: number;
  readonly blades: readonly Blade[];
  readonly flying: readonly Flying[];
  /** Blades in hand on this log. */
  readonly hand: PerSeat<number>;
  /** Blades of this log that stuck and that clashed (the green and dim dots). */
  readonly stuck: PerSeat<number>;
  readonly lost: PerSeat<number>;
  readonly points: PerSeat<number>;
  readonly lastThrow: PerSeat<number>;
  /** After the time guard with level points: the next stuck blade wins. */
  readonly suddenDeath: boolean;
  readonly winner: Seat | null;
}

export interface KnifeAction {
  readonly type: "throw";
}

export interface KnifeView {
  readonly you: Seat;
  readonly tick: number;
  readonly angle: number;
  /** Signed turning speed now, degrees a second. */
  readonly omega: number;
  readonly stage: number;
  readonly blades: readonly Blade[];
  readonly flying: readonly Flying[];
  readonly hand: PerSeat<number>;
  readonly stuck: PerSeat<number>;
  readonly lost: PerSeat<number>;
  readonly points: PerSeat<number>;
  /** Steps until the seat may throw again; 0 when it may. */
  readonly cooldown: number;
  readonly suddenDeath: boolean;
  readonly winner: Seat | null;
}
