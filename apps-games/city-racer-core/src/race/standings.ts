import type { LapState } from "../lap/lap";
import type { Track } from "../track/track";

const HZ = 60;
const MARK = 10;

/** One racer's way round: metres raced, and when each 10 m mark was passed. */
export class Progress {
  distance = 0;
  /** Tick it finished on. */
  finished: number | undefined;
  estimated = false;
  private readonly log: number[] = [];

  constructor(private readonly track: Track) {}

  /**
   * Metres since the start line, from the laps and checkpoints passed plus the way on from the
   * last one. Never past the next checkpoint, so cutting one counts for nothing.
   */
  update(lap: LapState, along: number, tick: number): void {
    const { length, circuit } = this.track;
    const { checkpoints } = circuit;
    const gate = (i: number) => this.track.alongAt(checkpoints[i] as number);
    const last = (lap.next - 1 + checkpoints.length) % checkpoints.length;
    const segment = (gate(lap.next) - gate(last) + length) % length || length;
    let past = (along - gate(last) + length) % length;
    if (past > length / 2) past -= length;
    this.distance = (lap.lap - 1) * length + gate(last) + Math.min(past, segment);
    while (this.log.length * MARK <= this.distance) this.log.push(tick);
  }

  /** The tick it first came `distance` metres, or nothing if it has not. */
  tickAt(distance: number): number | undefined {
    const k = Math.floor(distance / MARK);
    const a = this.log[k];
    if (distance < 0 || a === undefined) return undefined;
    const b = this.log[k + 1] ?? a;
    return a + (b - a) * (distance / MARK - k);
  }

  /** Seconds since `ahead` was where this one is now. */
  gapTo(ahead: Progress, tick: number): number | undefined {
    const then = ahead.tickAt(this.distance);
    return then === undefined ? undefined : Math.max(0, tick - then) / HZ;
  }
}

/** Places: finishers by time, then by distance; a tie stays as it was. */
export function order<T extends { progress: Progress }>(previous: readonly T[]): T[] {
  return [...previous].sort((a, b) => {
    const p = a.progress;
    const q = b.progress;
    if (p.finished !== undefined || q.finished !== undefined)
      return (p.finished ?? Number.MAX_SAFE_INTEGER) - (q.finished ?? Number.MAX_SAFE_INTEGER);
    return q.distance - p.distance;
  });
}
