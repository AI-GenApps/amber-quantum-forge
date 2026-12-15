import {
  type Battle,
  CHARGE_MAX,
  type Input,
  type Move,
  PLAYING,
  recordMoves,
  step,
  TICK_RATE,
} from "@web-games/crowd-cannon-core";

/** Milliseconds of one simulation tick. */
export const TICK_MS = 1000 / TICK_RATE;
/** The most ticks one frame may run; a longer stall drops the rest instead of spiralling. */
export const MAX_CATCH_UP = 6;

export interface RunnerHooks {
  /** Called right before every tick's input is read (the dev stress level tops up the field here). */
  readonly beforeTick?: (battle: Battle) => void;
  /** Called after every tick with that tick's events (flat quadruples, valid only during the call). */
  readonly onEvents?: (events: readonly number[], battle: Battle) => void;
  /** Called once, on the tick the run ends. */
  readonly onEnd?: (battle: Battle) => void;
}

export type InputReader = (battle: Battle) => Input;

/**
 * Owns the fixed-step loop of one battle: it turns elapsed wall time into whole ticks, records the
 * per-tick input log and remembers where the cannon and champion were one tick ago, so the renderer
 * can interpolate. It never touches the DOM or a clock; the caller feeds it frame times.
 */
export class BattleRunner {
  paused = false;
  prevCx: number;
  prevChX: number;
  prevChY: number;
  private acc = 0;
  private ended = false;
  private readonly log: Input[] = [];

  constructor(
    readonly battle: Battle,
    private read: InputReader,
    private readonly hooks: RunnerHooks = {},
  ) {
    this.prevCx = battle.cx;
    this.prevChX = battle.chX;
    this.prevChY = battle.chY;
  }

  /** Swaps who plays (a person, or a scripted bot in tests). */
  setReader(read: InputReader): void {
    this.read = read;
  }

  /** Fraction of the next tick that has elapsed: 0 right after a tick, up to 1. */
  get alpha(): number {
    return this.battle.status === PLAYING ? Math.min(1, this.acc / TICK_MS) : 1;
  }

  get over(): boolean {
    return this.battle.status !== PLAYING;
  }

  get ticks(): number {
    return this.log.length;
  }

  /** The input log as replayable moves (the move list a server verifies). */
  moves(): Move[] {
    return recordMoves(this.log);
  }

  /** Advances by `dtMs` of wall time; returns how many ticks ran. */
  frame(dtMs: number): number {
    if (this.paused || this.over) return 0;
    this.acc = Math.min(this.acc + Math.max(0, dtMs), MAX_CATCH_UP * TICK_MS);
    let ran = 0;
    while (this.acc >= TICK_MS && !this.over) {
      this.acc -= TICK_MS;
      this.tick();
      ran += 1;
    }
    return ran;
  }

  /** Runs up to `ticks` ticks at once (tests and the fast-forward hook). */
  advance(ticks: number): number {
    let ran = 0;
    while (ran < ticks && !this.over) {
      this.tick();
      ran += 1;
    }
    this.acc = 0;
    return ran;
  }

  private tick(): void {
    const b = this.battle;
    this.prevCx = b.cx;
    this.prevChX = b.chX;
    this.prevChY = b.chY;
    this.hooks.beforeTick?.(b);
    const input = this.read(b);
    this.log.push(input);
    step(b, input);
    this.hooks.onEvents?.(b.events, b);
    if (this.over && !this.ended) {
      this.ended = true;
      this.hooks.onEnd?.(b);
    }
  }
}

/** Charge as a fraction 0..1 of the meter. */
export const chargeFraction = (battle: Battle): number => Math.min(1, battle.charge / CHARGE_MAX);
