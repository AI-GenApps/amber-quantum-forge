import { beforeEach, describe, expect, it } from "bun:test";
import { silentLogger } from "../src/log";
import { DeadlineScheduler, type SchedulerOptions } from "../src/scheduler";
import {
  FakeAdvance,
  FakeClock,
  FakeListener,
  FakeLock,
  FakeSource,
  flush,
  LockHub,
  row,
} from "./support";

let clock: FakeClock;
let source: FakeSource;
let hub: LockHub;
let listener: FakeListener;
let advance: FakeAdvance;

beforeEach(() => {
  clock = new FakeClock();
  source = new FakeSource();
  hub = new LockHub();
  listener = new FakeListener();
  advance = new FakeAdvance();
  // Like the real API, a handled deadline leaves the table unless a test says otherwise.
  advance.onRequest = (request) =>
    source.remove({ gameId: request.gameId, kind: request.kind, subjectId: request.subjectId });
});

function scheduler(options: SchedulerOptions = {}, id = "a", sharedHub = hub): DeadlineScheduler {
  return new DeadlineScheduler({
    source,
    lock: new FakeLock(sharedHub, id),
    listener,
    advance,
    log: silentLogger,
    clock,
    options: { random: () => 1, ...options },
  });
}

describe("firing", () => {
  it("fires a loaded deadline once, when it falls due", async () => {
    source.set(row({ dueAtMs: clock.now() + 5_000, subjectId: "m1", version: 3 }));
    const s = scheduler();
    await s.start();
    expect(s.isLeader()).toBe(true);
    expect(s.stats().timersArmed).toBe(1);
    await clock.advance(4_999);
    expect(advance.requests).toHaveLength(0);
    await clock.advance(1);
    expect(advance.requests).toEqual([
      { gameId: "ludo", kind: "match", subjectId: "m1", version: 3 },
    ]);
    await clock.advance(60_000);
    expect(advance.requests).toHaveLength(1);
    expect(s.stats().timersArmed).toBe(0);
    await s.stop();
  });

  it("fires already overdue deadlines immediately, oldest first", async () => {
    source.set(row({ subjectId: "late", dueAtMs: clock.now() - 10_000 }));
    source.set(row({ subjectId: "later", dueAtMs: clock.now() - 1_000 }));
    const s = scheduler();
    await s.start();
    await clock.advance(0);
    expect(advance.requests.map((r) => r.subjectId)).toEqual(["late", "later"]);
    await s.stop();
  });

  it("only arms deadlines inside the horizon and picks the rest up on a reload", async () => {
    source.set(row({ subjectId: "far", dueAtMs: clock.now() + 30 * 60_000 }));
    const s = scheduler({ horizonMs: 10 * 60_000, refillMs: 60_000 });
    await s.start();
    expect(s.stats().timersArmed).toBe(0);
    await clock.advance(25 * 60_000);
    expect(s.stats().timersArmed).toBe(1);
    await clock.advance(5 * 60_000);
    expect(advance.requests.map((r) => r.subjectId)).toEqual(["far"]);
    await s.stop();
  });

  it("reports scheduler lag percentiles", async () => {
    source.set(row({ subjectId: "m1", dueAtMs: clock.now() - 400 }));
    const s = scheduler();
    await s.start();
    await clock.advance(0);
    expect(s.stats().lagP50Ms).toBe(400);
    expect(s.stats().fires).toBe(1);
    expect(s.stats().lastFireAtMs).toBe(clock.now());
    await s.stop();
  });

  it("caps requests in flight and starts the rest as they finish", async () => {
    for (const id of ["a", "b", "c"]) source.set(row({ subjectId: id, dueAtMs: clock.now() }));
    let release: () => void = () => {};
    advance.gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const s = scheduler({ concurrency: 2 });
    await s.start();
    await clock.advance(0);
    expect(advance.requests).toHaveLength(2);
    expect(s.stats().inFlight).toBe(2);
    release();
    await flush();
    expect(advance.requests).toHaveLength(3);
    await s.stop();
  });
});

describe("following changes", () => {
  it("arms a deadline announced by a notification", async () => {
    const s = scheduler();
    await s.start();
    source.set(row({ subjectId: "m9", dueAtMs: clock.now() + 2_000 }));
    listener.emit("ludo:match:m9");
    await flush();
    expect(s.stats().timersArmed).toBe(1);
    await clock.advance(2_000);
    expect(advance.requests.map((r) => r.subjectId)).toEqual(["m9"]);
    await s.stop();
  });

  it("keeps a subject id that contains colons whole", async () => {
    const s = scheduler();
    await s.start();
    source.set(row({ subjectId: "prod:abc:def", dueAtMs: clock.now() + 1_000 }));
    listener.emit("ludo:match:prod:abc:def");
    await flush();
    await clock.advance(1_000);
    expect(advance.requests[0]?.subjectId).toBe("prod:abc:def");
    await s.stop();
  });

  it("moves a timer when the deadline is rewritten", async () => {
    source.set(row({ subjectId: "m1", dueAtMs: clock.now() + 2_000, version: 1 }));
    const s = scheduler();
    await s.start();
    source.set(row({ subjectId: "m1", dueAtMs: clock.now() + 9_000, version: 2 }));
    listener.emit("ludo:match:m1");
    await flush();
    await clock.advance(8_000);
    expect(advance.requests).toHaveLength(0);
    await clock.advance(1_000);
    expect(advance.requests).toEqual([
      { gameId: "ludo", kind: "match", subjectId: "m1", version: 2 },
    ]);
    await s.stop();
  });

  it("drops a timer when the deadline row is deleted", async () => {
    source.set(row({ subjectId: "m1", dueAtMs: clock.now() + 2_000 }));
    const s = scheduler();
    await s.start();
    source.remove({ gameId: "ludo", kind: "match", subjectId: "m1" });
    listener.emit("ludo:match:m1");
    await flush();
    expect(s.stats().timersArmed).toBe(0);
    await clock.advance(10_000);
    expect(advance.requests).toHaveLength(0);
    await s.stop();
  });

  it("ignores a notification older than what is armed", async () => {
    source.set(row({ subjectId: "m1", dueAtMs: clock.now() + 2_000, version: 5 }));
    const s = scheduler();
    await s.start();
    source.set(row({ subjectId: "m1", dueAtMs: clock.now() + 50_000, version: 4 }));
    listener.emit("ludo:match:m1");
    await flush();
    await clock.advance(2_000);
    expect(advance.requests).toHaveLength(1);
    expect(advance.requests[0]?.version).toBe(5);
    await s.stop();
  });

  it("ignores payloads that are not deadline notifications", async () => {
    const s = scheduler();
    await s.start();
    listener.emit("garbage");
    await flush();
    expect(source.finds).toBe(0);
    await s.stop();
  });

  it("reloads after the notification connection comes back", async () => {
    const s = scheduler();
    await s.start();
    const before = source.loads;
    source.set(row({ subjectId: "missed", dueAtMs: clock.now() + 1_000 }));
    listener.reconnect();
    await flush();
    expect(source.loads).toBeGreaterThan(before);
    expect(s.stats().timersArmed).toBe(1);
    await s.stop();
  });

  it("forgets armed rows that a reload no longer finds", async () => {
    source.set(row({ subjectId: "gone", dueAtMs: clock.now() + 30_000 }));
    const s = scheduler({ refillMs: 10_000 });
    await s.start();
    expect(s.stats().timersArmed).toBe(1);
    source.remove({ gameId: "ludo", kind: "match", subjectId: "gone" });
    await clock.advance(10_000);
    expect(s.stats().timersArmed).toBe(0);
    await s.stop();
  });
});

describe("the API's answer", () => {
  it("arms the next deadline the API reports", async () => {
    source.set(row({ subjectId: "m1", dueAtMs: clock.now() + 1_000, version: 1 }));
    advance.enqueue({ kind: "done", next: { dueAtMs: clock.now() + 4_000, version: 2 } });
    const s = scheduler();
    await s.start();
    await clock.advance(1_000);
    expect(advance.requests).toHaveLength(1);
    expect(s.stats().timersArmed).toBe(1);
    await clock.advance(3_000);
    expect(advance.requests.map((r) => r.version)).toEqual([1, 2]);
    await s.stop();
  });

  it("backs off when a deadline is still due after the API ran", async () => {
    source.set(row({ subjectId: "stuck", dueAtMs: clock.now(), version: 1 }));
    advance.fallback = { kind: "done", next: { dueAtMs: clock.now() - 1, version: 1 } };
    const s = scheduler({ backoffBaseMs: 1_000, minRefireMs: 1_000, maxAttempts: 3 });
    await s.start();
    await clock.advance(0);
    expect(advance.requests).toHaveLength(1);
    await clock.advance(999);
    expect(advance.requests).toHaveLength(1);
    await clock.advance(1);
    expect(advance.requests).toHaveLength(2);
    await clock.advance(2_000);
    expect(advance.requests).toHaveLength(3);
    await clock.advance(4_000);
    expect(advance.requests).toHaveLength(4);
    // maxAttempts exceeded: dropped until the next reload.
    expect(s.stats().timersArmed).toBe(0);
    await s.stop();
  });

  it("retries a failed request with growing delays, honouring Retry-After", async () => {
    source.set(row({ subjectId: "m1", dueAtMs: clock.now() }));
    advance.enqueue(
      { kind: "retry", reason: "status_503" },
      { kind: "retry", reason: "status_429", retryAfterMs: 10_000 },
    );
    const s = scheduler({ backoffBaseMs: 1_000 });
    await s.start();
    await clock.advance(0);
    expect(advance.requests).toHaveLength(1);
    await clock.advance(1_000);
    expect(advance.requests).toHaveLength(2);
    await clock.advance(9_999);
    expect(advance.requests).toHaveLength(2);
    await clock.advance(1);
    expect(advance.requests).toHaveLength(3);
    expect(s.stats().failures).toBe(2);
    expect(s.stats().timersArmed).toBe(0);
    await s.stop();
  });

  it("gives up after the attempt budget and lets the reload try again", async () => {
    source.set(row({ subjectId: "m1", dueAtMs: clock.now() }));
    advance.onRequest = null;
    advance.fallback = { kind: "retry", reason: "status_500" };
    const s = scheduler({ maxAttempts: 2, backoffBaseMs: 1_000, refillMs: 600_000 });
    await s.start();
    await clock.advance(0);
    await clock.advance(1_000);
    await clock.advance(2_000);
    expect(advance.requests).toHaveLength(3);
    expect(s.stats().timersArmed).toBe(0);
    await clock.advance(600_000);
    expect(advance.requests.length).toBeGreaterThan(3);
    await s.stop();
  });

  it("drops a deadline the API rejects", async () => {
    source.set(row({ subjectId: "m1", dueAtMs: clock.now() }));
    advance.onRequest = null;
    advance.enqueue({ kind: "reject", reason: "status_404" });
    const s = scheduler();
    await s.start();
    await clock.advance(0);
    await clock.advance(30_000);
    expect(advance.requests).toHaveLength(1);
    await s.stop();
  });

  it("does not retry a rejected row on every reload, only once its version changes", async () => {
    source.set(row({ subjectId: "m1", dueAtMs: clock.now(), version: 1 }));
    advance.onRequest = null;
    advance.fallback = { kind: "reject", reason: "status_404" };
    const s = scheduler({ refillMs: 60_000 });
    await s.start();
    await clock.advance(0);
    expect(advance.requests).toHaveLength(1);
    await clock.advance(300_000);
    expect(advance.requests).toHaveLength(1);
    source.set(row({ subjectId: "m1", dueAtMs: clock.now(), version: 2 }));
    await clock.advance(60_000);
    expect(advance.requests).toHaveLength(2);
    expect(advance.requests[1]?.version).toBe(2);
    await s.stop();
  });

  it("leaves a row alone for the cooldown after its retries ran out, then tries again", async () => {
    source.set(row({ subjectId: "m1", dueAtMs: clock.now(), version: 1 }));
    advance.onRequest = null;
    advance.fallback = { kind: "retry", reason: "status_500" };
    const s = scheduler({
      maxAttempts: 1,
      backoffBaseMs: 1_000,
      refillMs: 30_000,
      giveUpCooldownMs: 120_000,
    });
    await s.start();
    await clock.advance(0);
    await clock.advance(1_000);
    expect(advance.requests).toHaveLength(2);
    await clock.advance(90_000);
    expect(advance.requests).toHaveLength(2);
    await clock.advance(60_000);
    expect(advance.requests.length).toBeGreaterThan(2);
    await s.stop();
  });

  it("looks a burst of notifications up in one read", async () => {
    const s = scheduler({ refillMs: 600_000 });
    await s.start();
    for (let i = 0; i < 50; i++) {
      source.set(row({ subjectId: `m${i}`, dueAtMs: clock.now() + 5_000, version: 1 }));
      listener.emit(`ludo:match:m${i}`);
    }
    await flush();
    expect(source.finds).toBeLessThanOrEqual(2);
    expect(s.stats().timersArmed).toBe(50);
    await s.stop();
  });

  it("ignores the answer for a deadline that was replaced while its request was out", async () => {
    source.set(row({ subjectId: "m1", dueAtMs: clock.now(), version: 1 }));
    let release: () => void = () => {};
    advance.gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    advance.fallback = { kind: "done", next: null };
    const s = scheduler();
    await s.start();
    await clock.advance(0);
    source.set(row({ subjectId: "m1", dueAtMs: clock.now() + 5_000, version: 2 }));
    listener.emit("ludo:match:m1");
    await flush();
    release();
    await flush();
    expect(s.stats().timersArmed).toBe(1);
    await clock.advance(5_000);
    expect(advance.requests.map((r) => r.version)).toEqual([1, 2]);
    await s.stop();
  });
});

describe("leadership", () => {
  it("lets only one of two instances fire", async () => {
    source.set(row({ subjectId: "m1", dueAtMs: clock.now() + 1_000 }));
    const leader = scheduler({}, "a");
    const standby = scheduler({}, "b");
    await leader.start();
    await standby.start();
    expect(leader.isLeader()).toBe(true);
    expect(standby.isLeader()).toBe(false);
    await clock.advance(1_000);
    expect(advance.requests).toHaveLength(1);
    await leader.stop();
    await standby.stop();
  });

  it("hands over when the leader stops", async () => {
    const first = scheduler({ leaderCheckMs: 1_000 }, "a");
    const second = scheduler({ leaderCheckMs: 1_000 }, "b");
    await first.start();
    await second.start();
    await first.stop();
    expect(hub.owner).toBeNull();
    await clock.advance(1_000);
    expect(second.isLeader()).toBe(true);
    await second.stop();
  });

  it("steps down and clears its timers when the lock is lost", async () => {
    source.set(row({ subjectId: "m1", dueAtMs: clock.now() + 60_000 }));
    const s = scheduler({ leaderCheckMs: 1_000 });
    await s.start();
    expect(s.stats().timersArmed).toBe(1);
    hub.owner = "someone-else";
    await clock.advance(1_000);
    expect(s.isLeader()).toBe(false);
    expect(s.stats().timersArmed).toBe(0);
    expect(listener.stops).toBe(1);
    await clock.advance(120_000);
    expect(advance.requests).toHaveLength(0);
    await s.stop();
  });

  it("reacquires after losing the lock when it becomes free", async () => {
    const s = scheduler({ leaderCheckMs: 1_000 });
    await s.start();
    hub.owner = "someone-else";
    await clock.advance(1_000);
    expect(s.isLeader()).toBe(false);
    hub.owner = null;
    await clock.advance(1_000);
    expect(s.isLeader()).toBe(true);
    expect(listener.starts).toBe(2);
    await s.stop();
  });

  it("stays a standby, without erroring, when the database is down", async () => {
    source.failLoads = true;
    const s = scheduler();
    await s.start();
    expect(s.isLeader()).toBe(true);
    expect(s.stats().timersArmed).toBe(0);
    await s.stop();
  });

  it("releases the lock and stops listening on stop", async () => {
    const lock = new FakeLock(hub, "a");
    const s = new DeadlineScheduler({
      source,
      lock,
      listener,
      advance,
      log: silentLogger,
      clock,
    });
    await s.start();
    await s.stop();
    expect(lock.releases).toBe(1);
    expect(listener.stops).toBe(1);
    expect(hub.owner).toBeNull();
  });
});
