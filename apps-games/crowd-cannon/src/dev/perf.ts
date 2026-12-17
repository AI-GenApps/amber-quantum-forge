export interface PerfReport {
  readonly frames: number;
  /** Mean wall time between frames, ms (16.7 = a steady 60 fps). */
  readonly avgFrameMs: number;
  readonly p95FrameMs: number;
  /** Mean CPU time of the simulation steps per frame, ms. */
  readonly avgSimMs: number;
  /** Mean CPU time spent preparing and submitting a frame to the GPU, ms. */
  readonly avgRenderMs: number;
  readonly maxGlims: number;
  readonly maxEnemies: number;
}

const MAX_SAMPLES = 1200;

/** Rolling frame-time statistics for the dev overlay and the Playwright perf check. */
export class PerfMeter {
  private frameMs: number[] = [];
  private simSum = 0;
  private renderSum = 0;
  private count = 0;
  private maxGlims = 0;
  private maxEnemies = 0;

  reset(): void {
    this.frameMs = [];
    this.simSum = 0;
    this.renderSum = 0;
    this.count = 0;
    this.maxGlims = 0;
    this.maxEnemies = 0;
  }

  record(frameMs: number, simMs: number, renderMs: number, glims: number, enemies: number): void {
    if (this.frameMs.length >= MAX_SAMPLES) this.frameMs.shift();
    this.frameMs.push(frameMs);
    this.simSum += simMs;
    this.renderSum += renderMs;
    this.count += 1;
    this.maxGlims = Math.max(this.maxGlims, glims);
    this.maxEnemies = Math.max(this.maxEnemies, enemies);
  }

  report(): PerfReport {
    const sorted = [...this.frameMs].sort((a, b) => a - b);
    const total = sorted.reduce((sum, ms) => sum + ms, 0);
    const n = sorted.length;
    return {
      frames: this.count,
      avgFrameMs: n === 0 ? 0 : total / n,
      p95FrameMs: n === 0 ? 0 : (sorted[Math.min(n - 1, Math.floor(n * 0.95))] as number),
      avgSimMs: this.count === 0 ? 0 : this.simSum / this.count,
      avgRenderMs: this.count === 0 ? 0 : this.renderSum / this.count,
      maxGlims: this.maxGlims,
      maxEnemies: this.maxEnemies,
    };
  }
}
