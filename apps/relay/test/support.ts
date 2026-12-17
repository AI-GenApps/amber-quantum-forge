import type { AdvanceRequest } from "@repo/match-core";
import type { Clock, TimerHandle } from "../src/clock";
import type {
  AdvanceClient,
  AdvanceOutcome,
  DeadlineKeyParts,
  DeadlineListener,
  DeadlineRow,
  DeadlineSource,
  LeaderLock,
} from "../src/scheduler-ports";

/// Fakes for the scheduler ports and a clock the tests drive by hand.

/** Lets queued promise callbacks run. Real timers: the fake clock never touches them. */
export async function flush(rounds = 5): Promise<void> {
  for (let i = 0; i < rounds; i++) await new Promise<void>((resolve) => setImmediate(resolve));
}

interface FakeTimer {
  at: number;
  fn: () => void;
  cancelled: boolean;
}

export class FakeClock implements Clock {
  private current: number;
  private timers: FakeTimer[] = [];

  constructor(startMs = 1_000_000) {
    this.current = startMs;
  }

  now(): number {
    return this.current;
  }

  setTimer(fn: () => void, delayMs: number): TimerHandle {
    const timer: FakeTimer = { at: this.current + Math.max(0, delayMs), fn, cancelled: false };
    this.timers.push(timer);
    return {
      cancel: () => {
        timer.cancelled = true;
      },
    };
  }

  pending(): number {
    return this.timers.filter((t) => !t.cancelled).length;
  }

  /** Moves time forward, running every timer that falls due, letting promises settle in between. */
  async advance(ms: number): Promise<void> {
    const target = this.current + ms;
    for (;;) {
      this.timers = this.timers.filter((t) => !t.cancelled);
      const due = this.timers.filter((t) => t.at <= target).sort((a, b) => a.at - b.at)[0];
      if (!due) break;
      this.timers = this.timers.filter((t) => t !== due);
      this.current = Math.max(this.current, due.at);
      due.fn();
      await flush();
    }
    this.current = target;
    await flush();
  }
}

const keyOf = (key: DeadlineKeyParts) => `${key.gameId}:${key.kind}:${key.subjectId}`;

export class FakeSource implements DeadlineSource {
  readonly rows = new Map<string, DeadlineRow>();
  loads = 0;
  finds = 0;
  failLoads = false;

  set(row: DeadlineRow): void {
    this.rows.set(keyOf(row), row);
  }

  remove(key: DeadlineKeyParts): void {
    this.rows.delete(keyOf(key));
  }

  async loadDue(untilMs: number, limit: number): Promise<DeadlineRow[]> {
    this.loads += 1;
    if (this.failLoads) throw new Error("db down");
    return Array.from(this.rows.values())
      .filter((row) => row.dueAtMs <= untilMs)
      .sort((a, b) => a.dueAtMs - b.dueAtMs)
      .slice(0, limit);
  }

  async find(key: DeadlineKeyParts): Promise<DeadlineRow | null> {
    this.finds += 1;
    return this.rows.get(keyOf(key)) ?? null;
  }

  async findMany(keys: readonly DeadlineKeyParts[]): Promise<DeadlineRow[]> {
    this.finds += 1;
    return keys.flatMap((key) => {
      const found = this.rows.get(keyOf(key));
      return found ? [found] : [];
    });
  }
}

export class LockHub {
  owner: string | null = null;
}

export class FakeLock implements LeaderLock {
  releases = 0;

  constructor(
    private readonly hub: LockHub,
    private readonly id: string,
  ) {}

  async tryAcquire(): Promise<boolean> {
    if (this.hub.owner === null) this.hub.owner = this.id;
    return this.hub.owner === this.id;
  }

  async verify(): Promise<boolean> {
    return this.hub.owner === this.id;
  }

  async release(): Promise<void> {
    this.releases += 1;
    if (this.hub.owner === this.id) this.hub.owner = null;
  }
}

export class FakeListener implements DeadlineListener {
  starts = 0;
  stops = 0;
  private notify: ((payload: string) => void) | null = null;
  private ready: (() => void) | null = null;

  async start(onNotify: (payload: string) => void, onReady: () => void) {
    this.starts += 1;
    this.notify = onNotify;
    this.ready = onReady;
    onReady();
    return async () => {
      this.stops += 1;
      this.notify = null;
    };
  }

  emit(payload: string): void {
    this.notify?.(payload);
  }

  reconnect(): void {
    this.ready?.();
  }
}

export class FakeAdvance implements AdvanceClient {
  readonly requests: AdvanceRequest[] = [];
  private readonly script: AdvanceOutcome[] = [];
  /** Outcome when the script is empty. */
  fallback: AdvanceOutcome = { kind: "done", next: null };
  gate: Promise<void> | null = null;
  /** Called with each request before it answers (a fake API may rewrite the source here). */
  onRequest: ((request: AdvanceRequest) => void) | null = null;

  enqueue(...outcomes: AdvanceOutcome[]): void {
    this.script.push(...outcomes);
  }

  async advance(request: AdvanceRequest): Promise<AdvanceOutcome> {
    this.requests.push(request);
    this.onRequest?.(request);
    if (this.gate) await this.gate;
    return this.script.shift() ?? this.fallback;
  }
}

export function row(overrides: Partial<DeadlineRow> & { dueAtMs: number }): DeadlineRow {
  return { gameId: "ludo", kind: "match", subjectId: "m1", version: 1, ...overrides };
}
