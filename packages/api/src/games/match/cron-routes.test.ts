import { describe, expect, it, vi } from "vitest";
import { CRON_SECRET, fakeAdapter, harness, NOW } from "./route-test-support";
import { SWEEP_BATCH_SIZE, SWEEP_OVERDUE_MS } from "./sweep";

const auth = { Authorization: `Bearer ${CRON_SECRET}` };
const at = (offsetMs: number) => new Date(NOW + offsetMs).toISOString();
const ref = (id: string, dueAt: string, version = 1, gameId = "fake") => ({
  gameId,
  kind: "match" as const,
  id,
  dueAt,
  version,
});
const get = (h: ReturnType<typeof harness>, path: string, headers: Record<string, string> = auth) =>
  h.app.fetch(new Request(`http://localhost${path}`, { headers }));

describe("GET /match/cron/sweep-deadlines", () => {
  it("fails closed without or with a wrong secret, and without CRON_SECRET", async () => {
    const h = harness();
    expect((await get(h, "/match/cron/sweep-deadlines", {})).status).toBe(401);
    expect(
      (await get(h, "/match/cron/sweep-deadlines", { Authorization: "Bearer nope" })).status,
    ).toBe(401);
    const unset = harness({ env: { CRON_SECRET: "" } });
    expect((await get(unset, "/match/cron/sweep-deadlines")).status).toBe(401);
  });

  it("advances only rows overdue by more than five seconds, oldest first", async () => {
    const h = harness();
    const adapter = fakeAdapter("fake", { outcome: { next: null } });
    h.registry.register(adapter);
    await h.scheduler.upsert(null, ref("b", at(-60_000)));
    await h.scheduler.upsert(null, ref("a", at(-120_000)));
    await h.scheduler.upsert(null, ref("fresh", at(-(SWEEP_OVERDUE_MS - 1_000))));
    await h.scheduler.upsert(null, ref("future", at(60_000)));
    const res = await get(h, "/match/cron/sweep-deadlines");
    expect(await res.json()).toEqual({ advanced: 2, failed: 0, unchanged: 0, truncated: false });
    expect(adapter.calls.map((c) => c.ref.id)).toEqual(["a", "b"]);
    expect(h.scheduler.all().map((row) => row.id)).toEqual(["fresh", "future"]);
    expect(h.telemetry.named("cron_advance")).toHaveLength(2);
    expect(h.telemetry.named("cron_advance")[0]).toMatchObject({ valueMs: 120_000, matchId: "a" });
  });

  it("records the subject kind the handler reports and keeps a newer deadline", async () => {
    const h = harness();
    h.registry.register({
      gameId: "fake",
      async advance(key) {
        // A command stored a newer deadline while the handler ran.
        await h.scheduler.upsert(null, ref(key.id, at(90_000), 4));
        return { next: null, subjectKind: "bot" };
      },
    });
    await h.scheduler.upsert(null, ref("a", at(-60_000)));
    await get(h, "/match/cron/sweep-deadlines");
    expect(h.telemetry.named("cron_advance")[0]).toMatchObject({ subjectKind: "bot" });
    expect(await h.scheduler.find(ref("a", ""))).toEqual(ref("a", at(90_000), 4));
  });

  it("ignores rows of games without a registered adapter", async () => {
    const h = harness();
    h.registry.register(fakeAdapter("fake", { outcome: { next: null } }));
    await h.scheduler.upsert(null, ref("x", at(-60_000), 1, "other"));
    const res = await get(h, "/match/cron/sweep-deadlines");
    expect((await res.json()).advanced).toBe(0);
    expect(h.scheduler.all()).toHaveLength(1);
  });

  it("leases a row whose handler reports no change, and applies a new deadline otherwise", async () => {
    const h = harness();
    const next = ref("moved", at(30_000), 2);
    h.registry.register({
      gameId: "fake",
      async advance(key) {
        return key.id === "moved" ? { next } : {};
      },
    });
    await h.scheduler.upsert(null, ref("moved", at(-60_000)));
    await h.scheduler.upsert(null, ref("same", at(-30_000)));
    const body = await (await get(h, "/match/cron/sweep-deadlines")).json();
    expect(body).toMatchObject({ advanced: 1, unchanged: 1 });
    expect(await h.scheduler.find(next)).toEqual(next);
    expect(Date.parse((await h.scheduler.find(ref("same", "")))?.dueAt ?? "")).toBe(NOW + 30_000);
  });

  it("keeps going when one handler throws, and retries the row after its lease", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const h = harness();
    h.registry.register({
      gameId: "fake",
      async advance(key) {
        if (key.id === "bad") throw new Error("boom");
        return { next: null };
      },
    });
    await h.scheduler.upsert(null, ref("bad", at(-90_000)));
    await h.scheduler.upsert(null, ref("good", at(-60_000)));
    const body = await (await get(h, "/match/cron/sweep-deadlines")).json();
    expect(body).toMatchObject({ advanced: 1, failed: 1 });
    // The failed row is leased (hidden for 30 s), not lost.
    const leased = await h.scheduler.find(ref("bad", ""));
    expect(Date.parse(leased?.dueAt ?? "")).toBe(NOW + 30_000);
    h.setNow(NOW + 40_000);
    const again = await (await get(h, "/match/cron/sweep-deadlines")).json();
    expect(again).toMatchObject({ failed: 1 });
  });

  it("does not hand a leased row to a second sweeper", async () => {
    const h = harness();
    const adapter = fakeAdapter("fake", { outcome: { next: null } });
    h.registry.register(adapter);
    await h.scheduler.upsert(null, ref("a", at(-60_000)));
    const claim = await h.scheduler.claimOverdue({
      nowMs: NOW,
      overdueMs: SWEEP_OVERDUE_MS,
      leaseMs: 30_000,
      gameIds: ["fake"],
    });
    expect(claim?.ref.id).toBe("a");
    const second = await h.scheduler.claimOverdue({
      nowMs: NOW,
      overdueMs: SWEEP_OVERDUE_MS,
      leaseMs: 30_000,
      gameIds: ["fake"],
    });
    expect(second).toBeNull();
  });

  it("stops at the batch size and says it was truncated", async () => {
    const h = harness();
    h.registry.register(fakeAdapter("fake", { outcome: { next: null } }));
    for (let i = 0; i < SWEEP_BATCH_SIZE + 5; i++) {
      await h.scheduler.upsert(null, ref(`m${i}`, at(-60_000 - i)));
    }
    const body = await (await get(h, "/match/cron/sweep-deadlines")).json();
    expect(body).toMatchObject({ advanced: SWEEP_BATCH_SIZE, truncated: true });
    expect(h.scheduler.all()).toHaveLength(5);
  });
});

describe("GET /match/cron/prune", () => {
  it("requires the cron secret", async () => {
    const h = harness();
    expect((await get(h, "/match/cron/prune", {})).status).toBe(401);
    expect(h.maintenance.calls).toHaveLength(0);
  });

  it("deletes telemetry older than 90 days and expired nonces", async () => {
    const h = harness();
    const res = await get(h, "/match/cron/prune");
    expect(await res.json()).toEqual({ prunedTelemetry: 3, prunedNonces: 2 });
    const [telemetry, nonces] = h.maintenance.calls;
    expect(telemetry?.before.getTime()).toBe(NOW - 90 * 24 * 60 * 60 * 1000);
    expect(nonces?.before.getTime()).toBe(NOW);
  });
});
