import { parseDeadlineNotify } from "@repo/match-core";
import { type Clock, systemClock, type TimerHandle } from "./clock";
import { MinHeap } from "./heap";
import { describeError, type Logger } from "./log";
import { percentile } from "./percentile";
import type {
  AdvanceClient,
  DeadlineKeyParts,
  DeadlineListener,
  DeadlineRow,
  DeadlineSource,
  LeaderLock,
} from "./scheduler-ports";

/// Deadline scheduler. One instance at a time is the leader (an advisory lock on a dedicated
/// database session); the others stand by and retry. The leader loads the deadlines due within the
/// horizon, keeps them in a min-heap driven by a single timer, listens to `match_deadline` to follow
/// changes, and when a deadline falls due asks the API to advance it. The API's advance is
/// idempotent and rewrites or deletes the deadline row, so the relay never decides anything about
/// the game: it only wakes the API at the right time. Anything it misses, the Vercel cron sweep
/// catches.

export interface SchedulerOptions {
  /** Deadlines due within this long from now are armed in memory. Default 10 min. */
  horizonMs?: number;
  /** How often the leader reloads deadlines (covers missed notifications). Default 60 s. */
  refillMs?: number;
  /** How often a standby retries for the lock, and the leader re-verifies it. Default 5 s. */
  leaderCheckMs?: number;
  /** Advance requests in flight at once. Default 16. */
  concurrency?: number;
  /** Failed attempts before an entry is dropped until the next reload. Default 6. */
  maxAttempts?: number;
  backoffBaseMs?: number;
  backoffMaxMs?: number;
  /**
   * How long a deadline whose retries ran out is left alone (a rejected one is left alone until
   * its version changes). Without this every reload would retry and log it again. Default 5 min.
   */
  giveUpCooldownMs?: number;
  /** Earliest a deadline that did not move is asked again. Default 1 s. */
  minRefireMs?: number;
  /** Rows loaded per reload. Default 10000. */
  loadLimit?: number;
  random?: () => number;
}

export interface SchedulerDeps {
  source: DeadlineSource;
  lock: LeaderLock;
  listener: DeadlineListener;
  advance: AdvanceClient;
  log: Logger;
  clock?: Clock;
  options?: SchedulerOptions;
}

export interface SchedulerStats {
  leader: boolean;
  timersArmed: number;
  inFlight: number;
  fires: number;
  failures: number;
  lastFireAtMs: number | null;
  lagP50Ms: number | null;
  lagP95Ms: number | null;
}

interface Entry {
  key: string;
  row: DeadlineRow;
  /** When the next request goes out. */
  fireAtMs: number;
  /** Failed or unproductive attempts for this version of the row. */
  attempts: number;
  /** Bumped on every reschedule so superseded heap items are recognised. */
  generation: number;
}

interface HeapItem {
  entry: Entry;
  generation: number;
  fireAtMs: number;
}

const LAG_WINDOW = 200;
/** Keys looked up in one read when notifications arrive in a burst. */
const NOTIFY_BATCH = 200;

function keyOf(parts: DeadlineKeyParts): string {
  return `${parts.gameId}:${parts.kind}:${parts.subjectId}`;
}

export class DeadlineScheduler {
  private readonly source: DeadlineSource;
  private readonly lock: LeaderLock;
  private readonly listener: DeadlineListener;
  private readonly advanceClient: AdvanceClient;
  private readonly log: Logger;
  private readonly clock: Clock;
  private readonly horizonMs: number;
  private readonly refillMs: number;
  private readonly leaderCheckMs: number;
  private readonly concurrency: number;
  private readonly maxAttempts: number;
  private readonly backoffBaseMs: number;
  private readonly backoffMaxMs: number;
  private readonly giveUpCooldownMs: number;
  private readonly minRefireMs: number;
  private readonly loadLimit: number;
  private readonly random: () => number;

  private readonly entries = new Map<string, Entry>();
  private readonly heap = new MinHeap<HeapItem>((a, b) => a.fireAtMs < b.fireAtMs);
  private readonly inFlight = new Set<Promise<void>>();
  private readonly lags: number[] = [];
  private readonly pendingNotifies = new Set<string>();
  /**
   * Rows the API rejected or that ran out of retries, by key. A reload skips a row while its
   * version is the one recorded (and, for a give-up, the cooldown has not passed), so a row that
   * can never be advanced is not retried and logged every minute.
   */
  private readonly quarantined = new Map<string, { version: number; untilMs: number | null }>();

  private running = false;
  private leader = false;
  private fires = 0;
  private failures = 0;
  private lastFireAtMs: number | null = null;
  private supervisorTimer: TimerHandle | null = null;
  private refillTimer: TimerHandle | null = null;
  private fireTimer: TimerHandle | null = null;
  private fireTimerAtMs: number | null = null;
  private stopListening: (() => Promise<void>) | null = null;
  private supervising: Promise<void> | null = null;
  private draining = false;
  private notifyRunning = false;
  private refilling: Promise<void> | null = null;

  constructor(deps: SchedulerDeps) {
    const options = deps.options ?? {};
    this.source = deps.source;
    this.lock = deps.lock;
    this.listener = deps.listener;
    this.advanceClient = deps.advance;
    this.log = deps.log;
    this.clock = deps.clock ?? systemClock;
    this.horizonMs = options.horizonMs ?? 10 * 60_000;
    this.refillMs = options.refillMs ?? 60_000;
    this.leaderCheckMs = options.leaderCheckMs ?? 5_000;
    this.concurrency = options.concurrency ?? 16;
    this.maxAttempts = options.maxAttempts ?? 6;
    this.backoffBaseMs = options.backoffBaseMs ?? 1_000;
    this.backoffMaxMs = options.backoffMaxMs ?? 60_000;
    this.giveUpCooldownMs = options.giveUpCooldownMs ?? 5 * 60_000;
    this.minRefireMs = options.minRefireMs ?? 1_000;
    this.loadLimit = options.loadLimit ?? 10_000;
    this.random = options.random ?? Math.random;
  }

  isLeader(): boolean {
    return this.leader;
  }

  stats(): SchedulerStats {
    return {
      leader: this.leader,
      timersArmed: this.entries.size,
      inFlight: this.inFlight.size,
      fires: this.fires,
      failures: this.failures,
      lastFireAtMs: this.lastFireAtMs,
      lagP50Ms: percentile(this.lags, 50),
      lagP95Ms: percentile(this.lags, 95),
    };
  }

  /** Starts competing for leadership. Returns once the first attempt has finished. */
  async start(): Promise<void> {
    if (this.running) return;
    this.running = true;
    await this.supervise();
  }

  /** Steps down, waits briefly for requests in flight and releases the lock. */
  async stop(graceMs = 5_000): Promise<void> {
    this.running = false;
    this.supervisorTimer?.cancel();
    this.supervisorTimer = null;
    await this.supervising;
    const pending = Array.from(this.inFlight);
    if (pending.length > 0) {
      let grace: TimerHandle | undefined;
      await Promise.race([
        Promise.allSettled(pending),
        new Promise<void>((resolve) => {
          grace = this.clock.setTimer(resolve, graceMs);
        }),
      ]);
      grace?.cancel();
    }
    await this.stepDown();
  }

  // ---- leadership -----------------------------------------------------------------------------

  private supervise(): Promise<void> {
    const run = this.superviseOnce().finally(() => {
      this.supervising = null;
      if (this.running) {
        this.supervisorTimer = this.clock.setTimer(() => void this.supervise(), this.leaderCheckMs);
      }
    });
    this.supervising = run;
    return run;
  }

  private async superviseOnce(): Promise<void> {
    try {
      if (this.leader) {
        if (!(await this.lock.verify())) {
          this.log.warn("leadership_lost");
          await this.stepDown();
        }
        return;
      }
      if (!(await this.lock.tryAcquire())) return;
      await this.becomeLeader();
    } catch (error) {
      this.log.error("supervisor_failed", describeError(error));
      await this.stepDown();
    }
  }

  private async becomeLeader(): Promise<void> {
    // Listen before loading, so a change made between the two is not lost.
    this.stopListening = await this.listener.start(
      (payload) => this.onNotify(payload),
      () => {
        // The first call comes before this instance is leader; `becomeLeader` loads itself.
        if (this.leader) void this.refill();
      },
    );
    this.leader = true;
    this.log.info("leadership_acquired");
    await this.refill();
    this.scheduleRefill();
  }

  private async stepDown(): Promise<void> {
    const wasLeader = this.leader;
    this.leader = false;
    this.refillTimer?.cancel();
    this.refillTimer = null;
    this.fireTimer?.cancel();
    this.fireTimer = null;
    this.fireTimerAtMs = null;
    this.entries.clear();
    this.heap.clear();
    this.pendingNotifies.clear();
    this.quarantined.clear();
    const stopListening = this.stopListening;
    this.stopListening = null;
    try {
      await stopListening?.();
    } catch (error) {
      this.log.warn("unlisten_failed", describeError(error));
    }
    try {
      await this.lock.release();
    } catch (error) {
      this.log.warn("lock_release_failed", describeError(error));
    }
    if (wasLeader) this.log.info("leadership_released");
  }

  // ---- loading --------------------------------------------------------------------------------

  private scheduleRefill(): void {
    this.refillTimer?.cancel();
    this.refillTimer = this.clock.setTimer(() => {
      if (!this.leader) return;
      void this.refill().finally(() => this.scheduleRefill());
    }, this.refillMs);
  }

  /** Reloads the deadlines due within the horizon and reconciles the armed set with them. */
  private refill(): Promise<void> {
    if (this.refilling) return this.refilling;
    const run = this.refillOnce()
      .catch((error) => this.log.error("refill_failed", describeError(error)))
      .finally(() => {
        this.refilling = null;
      });
    this.refilling = run;
    return run;
  }

  private async refillOnce(): Promise<void> {
    if (!this.leader) return;
    const rows = await this.source.loadDue(this.clock.now() + this.horizonMs, this.loadLimit);
    if (!this.leader) return;
    const loaded = new Set<string>();
    for (const row of rows) {
      loaded.add(keyOf(row));
      this.upsert(row);
    }
    // A complete load shows which rows are gone (a notification may have been missed).
    if (rows.length < this.loadLimit) {
      for (const [key, entry] of Array.from(this.entries)) {
        if (!loaded.has(key) && entry.attempts === 0) this.entries.delete(key);
      }
      for (const key of Array.from(this.quarantined.keys())) {
        if (!loaded.has(key)) this.quarantined.delete(key);
      }
    }
    this.armTimer();
  }

  // ---- following changes ----------------------------------------------------------------------

  private onNotify(payload: string): void {
    if (!this.leader) return;
    const key = parseDeadlineNotify(payload);
    if (!key) {
      this.log.warn("notify_unparsable");
      return;
    }
    this.pendingNotifies.add(JSON.stringify([key.gameId, key.kind, key.subjectId]));
    if (this.notifyRunning) return;
    this.notifyRunning = true;
    void this.drainNotifies();
  }

  /** Notifications are read in batches, repeats of a key coalesced, so reads cannot land out of order. */
  private async drainNotifies(): Promise<void> {
    try {
      while (this.leader && this.pendingNotifies.size > 0) {
        const batch = Array.from(this.pendingNotifies).slice(0, NOTIFY_BATCH);
        for (const item of batch) this.pendingNotifies.delete(item);
        const keys = batch.map((item) => {
          const [gameId, kind, subjectId] = JSON.parse(item) as [
            string,
            DeadlineRow["kind"],
            string,
          ];
          return { gameId, kind, subjectId };
        });
        try {
          const rows = await this.source.findMany(keys);
          if (!this.leader) return;
          const byKey = new Map(rows.map((row) => [keyOf(row), row]));
          for (const key of keys) {
            const row = byKey.get(keyOf(key));
            if (row && row.dueAtMs <= this.clock.now() + this.horizonMs) this.upsert(row);
            else this.entries.delete(keyOf(key));
          }
          this.armTimer();
        } catch (error) {
          this.log.warn("notify_lookup_failed", describeError(error));
        }
      }
    } finally {
      // No await between the loop's last check and this line, so a notification cannot slip in.
      this.notifyRunning = false;
    }
  }

  /** Arms or replaces the entry for `row`, unless the row is an older version of what is armed. */
  private upsert(row: DeadlineRow): void {
    const key = keyOf(row);
    const quarantine = this.quarantined.get(key);
    if (quarantine) {
      const stillHeld =
        quarantine.version === row.version &&
        (quarantine.untilMs === null || this.clock.now() < quarantine.untilMs);
      if (stillHeld) return;
      this.quarantined.delete(key);
    }
    const existing = this.entries.get(key);
    if (existing) {
      if (existing.row.version > row.version) return;
      if (existing.row.version === row.version && existing.row.dueAtMs === row.dueAtMs) return;
    }
    const entry: Entry = {
      key,
      row,
      fireAtMs: row.dueAtMs,
      attempts: 0,
      generation: (existing?.generation ?? 0) + 1,
    };
    this.entries.set(key, entry);
    this.heap.push({ entry, generation: entry.generation, fireAtMs: entry.fireAtMs });
  }

  // ---- firing ---------------------------------------------------------------------------------

  private armTimer(): void {
    if (!this.leader) return;
    let top = this.heap.peek();
    while (top && !this.isCurrent(top)) {
      this.heap.pop();
      top = this.heap.peek();
    }
    // At the concurrency cap nothing can start; a finishing request drains and re-arms.
    if (!top || this.inFlight.size >= this.concurrency) {
      this.fireTimer?.cancel();
      this.fireTimer = null;
      this.fireTimerAtMs = null;
      return;
    }
    if (this.fireTimer && this.fireTimerAtMs === top.fireAtMs) return;
    this.fireTimer?.cancel();
    this.fireTimerAtMs = top.fireAtMs;
    this.fireTimer = this.clock.setTimer(
      () => {
        this.fireTimer = null;
        this.fireTimerAtMs = null;
        this.drain();
      },
      Math.max(0, top.fireAtMs - this.clock.now()),
    );
  }

  private isCurrent(item: HeapItem): boolean {
    return (
      this.entries.get(item.entry.key) === item.entry && item.entry.generation === item.generation
    );
  }

  /** Starts requests for every due entry, up to the concurrency cap, then re-arms the timer. */
  private drain(): void {
    if (!this.leader || !this.running || this.draining) return;
    this.draining = true;
    try {
      for (;;) {
        const top = this.heap.peek();
        if (!top) break;
        if (!this.isCurrent(top)) {
          this.heap.pop();
          continue;
        }
        if (top.fireAtMs > this.clock.now() || this.inFlight.size >= this.concurrency) break;
        this.heap.pop();
        this.fire(top.entry);
      }
    } finally {
      this.draining = false;
    }
    this.armTimer();
  }

  private fire(entry: Entry): void {
    // The entry stays in the map while its request is out, so a notification for the same row
    // replaces it and the result of this request is then ignored.
    const startedAt = this.clock.now();
    if (entry.attempts === 0) this.recordLag(Math.max(0, startedAt - entry.row.dueAtMs));
    const task: Promise<void> = this.advanceClient
      .advance({
        gameId: entry.row.gameId,
        kind: entry.row.kind,
        subjectId: entry.row.subjectId,
        version: entry.row.version,
      })
      .then(
        (outcome) => this.settle(entry, outcome),
        (error) => {
          // The client contract is to return an outcome, never throw.
          this.log.error("advance_client_threw", describeError(error));
          this.settle(entry, { kind: "retry", reason: "client_threw" });
        },
      )
      .finally(() => {
        this.inFlight.delete(task);
        this.drain();
      });
    this.inFlight.add(task);
  }

  private settle(entry: Entry, outcome: Awaited<ReturnType<AdvanceClient["advance"]>>): void {
    if (!this.leader || this.entries.get(entry.key) !== entry) return;
    const now = this.clock.now();
    if (outcome.kind === "reject") {
      this.failures += 1;
      this.entries.delete(entry.key);
      this.quarantined.set(entry.key, { version: entry.row.version, untilMs: null });
      this.log.error("advance_rejected", { key: entry.key, reason: outcome.reason });
      return;
    }
    if (outcome.kind === "retry") {
      this.failures += 1;
      this.retry(entry, now, outcome.reason, outcome.retryAfterMs);
      return;
    }
    this.fires += 1;
    this.lastFireAtMs = now;
    const next = outcome.next;
    if (!next) {
      this.entries.delete(entry.key);
      return;
    }
    const unmoved = next.version === entry.row.version && next.dueAtMs <= now;
    if (unmoved) {
      // The API ran but the deadline is still due (clock skew, or a handler that left it alone).
      this.retry(entry, now, "unmoved", undefined);
      return;
    }
    this.entries.delete(entry.key);
    if (next.dueAtMs <= now + this.horizonMs) {
      this.upsert({ ...entry.row, dueAtMs: next.dueAtMs, version: next.version });
    }
  }

  private retry(entry: Entry, now: number, reason: string, retryAfterMs: number | undefined): void {
    const attempts = entry.attempts + 1;
    if (attempts > this.maxAttempts) {
      this.log.error("advance_gave_up", { key: entry.key, reason, attempts });
      this.entries.delete(entry.key);
      this.quarantined.set(entry.key, {
        version: entry.row.version,
        untilMs: now + this.giveUpCooldownMs,
      });
      return;
    }
    const exponential = Math.min(this.backoffMaxMs, this.backoffBaseMs * 2 ** (attempts - 1));
    const jittered = exponential * (0.5 + this.random() * 0.5);
    const delay = Math.max(this.minRefireMs, jittered, retryAfterMs ?? 0);
    if (attempts >= 3) this.log.warn("advance_retrying", { key: entry.key, reason, attempts });
    const next: Entry = {
      ...entry,
      attempts,
      fireAtMs: now + delay,
      generation: entry.generation + 1,
    };
    this.entries.set(entry.key, next);
    this.heap.push({ entry: next, generation: next.generation, fireAtMs: next.fireAtMs });
  }

  private recordLag(lagMs: number): void {
    this.lags.push(lagMs);
    if (this.lags.length > LAG_WINDOW) this.lags.shift();
  }
}
