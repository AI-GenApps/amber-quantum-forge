import type { Track, TrackPosition } from "../track/track";

const HZ = 60;
/** Ticks of 3, 2, 1 before GO. */
export const COUNTDOWN_TICKS = 3 * HZ;
const WRONG_WAY_SPEED = 3;
const WRONG_WAY_TICKS = HZ;
const RIGHT_WAY_TICKS = HZ / 2;
/** A longer move than this in one step is a jump, not driving. */
const MAX_STEP_METRES = 20;

export interface LapResult {
  /** Seconds. */
  time: number;
  /** Seconds from the start of the lap at each checkpoint after the line, then the finish. */
  splits: number[];
}

export interface LapState {
  /** 3, 2, 1 before the start, then 0. */
  countdown: number;
  /** The lap being driven, from 1. */
  lap: number;
  /** Seconds into this lap. */
  time: number;
  /** Which checkpoint comes next; 0 is the finish line. */
  next: number;
  splits: number[];
  last: LapResult | undefined;
  best: LapResult | undefined;
  wrongWay: boolean;
}

/** Countdown, checkpoints in order, lap times and the wrong-way warning. */
export class Lap {
  private countdownTicks = COUNTDOWN_TICKS;
  private ticks = 0;
  private lapNumber = 1;
  private next = 1;
  private splits: number[] = [];
  private last: LapResult | undefined;
  private best: LapResult | undefined;
  private previous: number | undefined;
  private wrongTicks = 0;
  private rightTicks = 0;
  private wrongWay = false;

  constructor(private readonly track: Track) {}

  get counting(): boolean {
    return this.countdownTicks > 0;
  }

  /** Start again from the grid. The best lap of this visit is kept. */
  restart(): void {
    this.countdownTicks = COUNTDOWN_TICKS;
    this.ticks = 0;
    this.lapNumber = 1;
    this.next = 1 % this.track.circuit.checkpoints.length;
    this.splits = [];
    this.last = undefined;
    this.previous = undefined;
    this.wrongTicks = 0;
    this.wrongWay = false;
  }

  /** The car was put back on the road: progress from the new place, the clock still running. */
  relocate(): void {
    this.previous = undefined;
    this.wrongTicks = 0;
    this.wrongWay = false;
  }

  /** One fixed step. `speed` is metres per second along the direction of travel of the road. */
  step(position: TrackPosition, speed: number): void {
    if (this.countdownTicks > 0) {
      this.countdownTicks--;
      this.previous = position.along;
      return;
    }
    this.ticks++;
    this.watchDirection(speed);
    const previous = this.previous;
    this.previous = position.along;
    if (previous === undefined) return;
    if (position.offset > position.right || position.offset < -position.left) return;
    const length = this.track.length;
    const moved = (((position.along - previous) % length) + length) % length;
    if (moved <= 0 || moved > MAX_STEP_METRES) return;
    this.pass(previous, moved);
  }

  /** The race moved a car up the road: a checkpoint jumped over counts as passed. */
  jump(to: number): void {
    const { length } = this.track;
    const moved = this.previous === undefined ? 0 : (to - this.previous + length) % length;
    if (moved > 0 && moved < length / 2) this.pass(this.previous as number, moved);
    this.relocate();
  }

  private pass(previous: number, moved: number): void {
    const { length } = this.track;
    const { checkpoints } = this.track.circuit;
    const gate = this.track.alongAt(checkpoints[this.next] as number);
    const ahead = (((gate - previous) % length) + length) % length;
    if (ahead <= 0 || ahead > moved) return;
    this.splits.push(this.ticks / HZ);
    if (this.next === 0) this.finish();
    else this.next = (this.next + 1) % checkpoints.length;
  }

  private finish(): void {
    const result = { time: this.ticks / HZ, splits: this.splits };
    this.last = result;
    if (!this.best || result.time < this.best.time) this.best = result;
    this.lapNumber++;
    this.ticks = 0;
    this.splits = [];
    this.next = 1 % this.track.circuit.checkpoints.length;
  }

  private watchDirection(speed: number): void {
    this.wrongTicks = speed < -WRONG_WAY_SPEED ? this.wrongTicks + 1 : 0;
    this.rightTicks = speed > 0 ? this.rightTicks + 1 : 0;
    if (this.wrongTicks >= WRONG_WAY_TICKS) this.wrongWay = true;
    if (this.rightTicks >= RIGHT_WAY_TICKS) this.wrongWay = false;
  }

  state(): LapState {
    return {
      countdown: Math.ceil(this.countdownTicks / HZ),
      lap: this.lapNumber,
      time: this.ticks / HZ,
      next: this.next,
      splits: [...this.splits],
      last: this.last,
      best: this.best,
      wrongWay: this.wrongWay,
    };
  }
}
