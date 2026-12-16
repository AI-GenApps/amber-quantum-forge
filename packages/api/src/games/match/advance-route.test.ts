import { describe, expect, it } from "vitest";
import { advanceBody, fakeAdapter, harness, NOW } from "./route-test-support";

const DUE = new Date(NOW - 2_000).toISOString();

async function post(h: ReturnType<typeof harness>, request: Request) {
  return h.app.fetch(request);
}

describe("POST /internal/advance", () => {
  it("advances a registered game and returns the stored next deadline", async () => {
    const h = harness();
    const adapter = fakeAdapter("fake", {
      outcome: { next: { gameId: "fake", kind: "match", id: "m1", dueAt: DUE, version: 2 } },
    });
    h.registry.register(adapter);
    const res = await post(h, await h.signedAdvance(advanceBody()));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      ok: true,
      status: "advanced",
      next: { gameId: "fake", kind: "match", id: "m1", version: 2 },
    });
    expect(adapter.calls).toHaveLength(1);
    expect(adapter.calls[0]?.ref).toEqual({ gameId: "fake", kind: "match", id: "m1", version: 1 });
    expect(h.telemetry.named("relay_advance")).toHaveLength(1);
  });

  it("clears the deadline when the handler returns next: null", async () => {
    const h = harness();
    h.registry.register(fakeAdapter("fake", { outcome: { next: null } }));
    await h.scheduler.upsert(null, {
      gameId: "fake",
      kind: "match",
      id: "m1",
      dueAt: DUE,
      version: 1,
    });
    const res = await post(h, await h.signedAdvance(advanceBody()));
    expect(await res.json()).toMatchObject({ status: "advanced", next: null });
    expect(h.scheduler.all()).toEqual([]);
  });

  it("leaves the deadline alone when the handler reports no change", async () => {
    const h = harness();
    h.registry.register(fakeAdapter("fake", { outcome: {} }));
    const ref = { gameId: "fake", kind: "match" as const, id: "m1", dueAt: DUE, version: 1 };
    await h.scheduler.upsert(null, ref);
    const res = await post(h, await h.signedAdvance(advanceBody()));
    expect((await res.json()).next).toEqual(ref);
  });

  it("is idempotent: the same version twice (fresh nonces) gives the same answer", async () => {
    const h = harness();
    let state = 0;
    h.registry.register(
      fakeAdapter("fake", {
        outcome: () => {
          state = 1; // applying twice must not change anything further
          return { next: null };
        },
      }),
    );
    const first = await (await post(h, await h.signedAdvance(advanceBody()))).json();
    const second = await (await post(h, await h.signedAdvance(advanceBody()))).json();
    expect(second).toEqual(first);
    expect(state).toBe(1);
  });

  it("drops a timer for a version older than the stored deadline", async () => {
    const h = harness();
    const adapter = fakeAdapter();
    h.registry.register(adapter);
    const current = { gameId: "fake", kind: "match" as const, id: "m1", dueAt: DUE, version: 5 };
    await h.scheduler.upsert(null, current);
    const res = await post(h, await h.signedAdvance(advanceBody({ version: 4 })));
    expect(await res.json()).toEqual({ ok: true, status: "stale", next: current });
    expect(adapter.calls).toHaveLength(0);
  });

  it("rejects a bad signature", async () => {
    const h = harness();
    h.registry.register(fakeAdapter());
    const request = await h.signedAdvance(advanceBody());
    const tampered = new Request(request.url, {
      method: "POST",
      headers: request.headers,
      body: JSON.stringify(advanceBody({ subjectId: "other" })),
    });
    const res = await post(h, tampered);
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ reason: "bad_signature" });
  });

  it("rejects a missing signature", async () => {
    const h = harness();
    const res = await post(
      h,
      new Request("http://localhost/internal/advance", {
        method: "POST",
        body: JSON.stringify(advanceBody()),
      }),
    );
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ reason: "missing_signature" });
  });

  it("rejects a stale timestamp", async () => {
    const h = harness();
    h.registry.register(fakeAdapter());
    const res = await post(h, await h.signedAdvance(advanceBody(), { nowMs: NOW - 120_000 }));
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ reason: "skew" });
  });

  it("rejects a replayed nonce even when another request used it first", async () => {
    const h = harness();
    const adapter = fakeAdapter();
    h.registry.register(adapter);
    const nonce = "0123456789abcdef0123456789abcdef";
    const first = await post(h, await h.signedAdvance(advanceBody(), { nonce }));
    expect(first.status).toBe(200);
    const replay = await post(h, await h.signedAdvance(advanceBody(), { nonce }));
    expect(replay.status).toBe(401);
    expect(await replay.json()).toMatchObject({ reason: "replay" });
    expect(adapter.calls).toHaveLength(1);
  });

  it("rejects a nonce that is not 32 lowercase hex characters", async () => {
    const h = harness();
    const request = await h.signedAdvance(advanceBody());
    const headers = new Headers(request.headers);
    headers.set("x-relay-nonce", "ABC");
    const res = await post(
      h,
      new Request(request.url, { method: "POST", headers, body: JSON.stringify(advanceBody()) }),
    );
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ reason: "bad_nonce" });
  });

  it("fails closed when no HMAC secret is configured", async () => {
    const h = harness({ env: { MATCH_RELAY_HMAC_SECRET: "" } });
    const res = await post(h, await h.signedAdvance(advanceBody()));
    expect(res.status).toBe(503);
  });

  it("answers 400 for a malformed body and 404 for an unknown game", async () => {
    const h = harness();
    h.registry.register(fakeAdapter());
    expect((await post(h, await h.signedAdvance("not json"))).status).toBe(400);
    expect((await post(h, await h.signedAdvance({ gameId: "fake", kind: "bogus" }))).status).toBe(
      400,
    );
    expect((await post(h, await h.signedAdvance(advanceBody({ gameId: "nope" })))).status).toBe(
      404,
    );
  });

  it("reports 500 and records nothing when the handler throws", async () => {
    const h = harness();
    h.registry.register(fakeAdapter("fake", { throws: new Error("boom") }));
    const res = await post(h, await h.signedAdvance(advanceBody()));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "advance_failed" });
    expect(h.telemetry.named("relay_advance")).toHaveLength(0);
  });

  it("rate limits per instance", async () => {
    const h = harness({ advanceRateLimitPerMinute: 2 });
    h.registry.register(fakeAdapter());
    expect((await post(h, await h.signedAdvance(advanceBody()))).status).toBe(200);
    expect((await post(h, await h.signedAdvance(advanceBody()))).status).toBe(200);
    const limited = await post(h, await h.signedAdvance(advanceBody()));
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBeTruthy();
  });

  it("rejects an oversized body", async () => {
    const h = harness();
    const res = await post(h, await h.signedAdvance("x".repeat(5_000)));
    expect(res.status).toBe(413);
  });
});
