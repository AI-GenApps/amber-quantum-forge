import { describe, expect, it } from "bun:test";
import { API_ADVANCE_PATH, readSignatureHeaders, verifyRequest } from "@repo/match-core";
import { HttpAdvanceClient } from "../src/advance-client";

const SECRET = "relay-hmac-secret-0123456789abcdef0123";
const REQUEST = { gameId: "ludo", kind: "match", subjectId: "prod:m1", version: 4 } as const;

function client(respond: (request: Request) => Response | Promise<Response>) {
  const seen: Array<{ url: string; method: string; headers: Headers; body: string }> = [];
  const fetchImpl = (async (url: string, init?: RequestInit) => {
    const request = new Request(url, init);
    seen.push({
      url: request.url,
      method: request.method,
      headers: request.headers,
      body: await request.clone().text(),
    });
    return respond(request);
  }) as unknown as typeof fetch;
  return {
    seen,
    client: new HttpAdvanceClient({
      baseUrl: "https://api.example.test",
      hmacSecret: SECRET,
      fetchImpl,
    }),
  };
}

describe("HttpAdvanceClient", () => {
  it("posts the request signed to the advance path", async () => {
    const { client: advance, seen } = client(() => Response.json({ ok: true, next: null }));
    await advance.advance(REQUEST);
    const request = seen[0] as (typeof seen)[number];
    expect(request.url).toBe(`https://api.example.test${API_ADVANCE_PATH}`);
    expect(request.method).toBe("POST");
    const body = request.body;
    expect(JSON.parse(body)).toEqual(REQUEST);
    expect(await verifyRequest(SECRET, readSignatureHeaders(request.headers), body)).toEqual({
      ok: true,
    });
  });

  it("returns the deadline the API now holds", async () => {
    const dueAt = "2026-12-16T12:00:30.000Z";
    const { client: advance } = client(() =>
      Response.json({ ok: true, status: "advanced", next: { dueAt, version: 5 } }),
    );
    expect(await advance.advance(REQUEST)).toEqual({
      kind: "done",
      next: { dueAtMs: Date.parse(dueAt), version: 5 },
    });
  });

  it("treats a 2xx with an unreadable body as done", async () => {
    const { client: advance } = client(() => new Response("ok", { status: 200 }));
    expect(await advance.advance(REQUEST)).toEqual({ kind: "done", next: null });
  });

  it("retries 5xx, 408 and 429 and reads Retry-After", async () => {
    for (const status of [500, 502, 503, 408]) {
      const { client: advance } = client(() => new Response("no", { status }));
      expect(await advance.advance(REQUEST)).toEqual({ kind: "retry", reason: `status_${status}` });
    }
    const { client: limited } = client(
      () => new Response("slow down", { status: 429, headers: { "retry-after": "7" } }),
    );
    expect(await limited.advance(REQUEST)).toEqual({
      kind: "retry",
      reason: "status_429",
      retryAfterMs: 7_000,
    });
  });

  it("rejects other client errors", async () => {
    for (const status of [400, 401, 404, 413]) {
      const { client: advance } = client(() => new Response("no", { status }));
      expect(await advance.advance(REQUEST)).toEqual({
        kind: "reject",
        reason: `status_${status}`,
      });
    }
  });

  it("retries a network failure without throwing", async () => {
    const { client: advance } = client(() => {
      throw new TypeError("fetch failed");
    });
    expect(await advance.advance(REQUEST)).toEqual({
      kind: "retry",
      reason: "request_failed:TypeError",
    });
  });
});
