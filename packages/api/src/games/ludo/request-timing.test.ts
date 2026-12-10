import { instrumentPostgresClient } from "@repo/db";
import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { ludoRequestTiming, normalizeLudoRoute } from "./request-timing";

/** A postgres.js-shaped fake: `unsafe` returns a lazy thenable query (sent
 * only when awaited) with a chainable `values()`, and `begin`/`savepoint`
 * hand a transaction handle to their callback. */
function fakePostgres(log: string[]) {
  const query = (text: string) => {
    const pending = {
      values() {
        return pending;
      },
      // biome-ignore lint/suspicious/noThenProperty: models a postgres.js lazy query
      then(onFulfilled?: (value: unknown) => unknown, onRejected?: (error: unknown) => unknown) {
        log.push(text);
        return new Promise((resolve) => setTimeout(() => resolve([{ text }]), 5)).then(
          onFulfilled,
          onRejected,
        );
      },
    };
    return pending;
  };
  const handle = () => ({
    unsafe: (text: string) => query(text),
    savepoint: async (callback: (sp: unknown) => unknown) => callback(handle()),
  });
  return {
    ...handle(),
    options: { parsers: {} },
    begin: async (callback: (tx: unknown) => unknown) => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      return callback(handle());
    },
  };
}

type FakeHandle = {
  unsafe: (text: string) => PromiseLike<unknown> & { values(): PromiseLike<unknown> };
  savepoint: (callback: (sp: FakeHandle) => unknown) => Promise<unknown>;
};

describe("ludoRequestTiming", () => {
  it("adds a Server-Timing header and logs counts, never the path's ids or tokens", async () => {
    const lines: string[] = [];
    const log: string[] = [];
    const client = instrumentPostgresClient(fakePostgres(log)) as unknown as FakeHandle & {
      begin: (callback: (tx: FakeHandle) => unknown) => Promise<unknown>;
    };
    const app = new Hono();
    app.use("*", ludoRequestTiming({ log: (line) => lines.push(line) }));
    app.get("/games/ludo/:environment/matches/:matchId/state", async (c) => {
      await client.begin(async (tx) => {
        await Promise.all([tx.unsafe("select 1").values(), tx.unsafe("select 2")]);
        await tx.savepoint(async (sp) => sp.unsafe("select 3"));
      });
      await client.unsafe("select 4");
      return c.json({ ok: true });
    });

    const response = await app.request(
      "/games/ludo/debug/matches/0b1c2d3e-4f50-6172-8394-a5b6c7d8e9f0/state",
      { headers: { authorization: "Bearer secret-token" } },
    );

    expect(response.status).toBe(200);
    const header = response.headers.get("server-timing") ?? "";
    expect(header).toMatch(/total;dur=[\d.]+/);
    expect(header).toContain('desc="q=4 tx=1"');
    expect(header).toMatch(/acquire;dur=[\d.]+/);
    expect(log).toEqual(["select 1", "select 2", "select 3", "select 4"]);

    expect(lines).toHaveLength(1);
    const entry = JSON.parse(lines[0]);
    expect(entry).toMatchObject({
      event: "ludo_request_timing",
      method: "GET",
      route: "/debug/matches/:id/state",
      status: 200,
      queries: 4,
      transactions: 1,
    });
    expect(entry.db_ms).toBeGreaterThan(0);
    expect(entry.db_ms).toBeLessThanOrEqual(entry.total_ms);
    expect(lines[0]).not.toContain("secret-token");
    expect(lines[0]).not.toContain("0b1c2d3e");
  });

  it("does not count queries outside a timed request", async () => {
    const log: string[] = [];
    const client = instrumentPostgresClient(fakePostgres(log)) as unknown as FakeHandle;
    await client.unsafe("select outside");
    expect(log).toEqual(["select outside"]);
  });

  it("logs production requests only when slow", async () => {
    const lines: string[] = [];
    const app = new Hono();
    app.use("*", ludoRequestTiming({ log: (line) => lines.push(line) }));
    app.get("/games/ludo/:environment/wallet", (c) => c.json({ ok: true }));
    await app.request("/games/ludo/production/wallet");
    await app.request("/games/ludo/debug/wallet");
    expect(lines.map((line) => JSON.parse(line).route)).toEqual(["/debug/wallet"]);
  });
});

describe("normalizeLudoRoute", () => {
  it("replaces ids, room codes and idempotency keys", () => {
    expect(
      normalizeLudoRoute("/api/games/ludo/debug/matchmaking/tickets/by-key/queue-abc123"),
    ).toBe("/debug/matchmaking/tickets/by-key/:key");
    expect(normalizeLudoRoute("/games/ludo/staging/rooms/QB6ASZ/join")).toBe(
      "/staging/rooms/:code/join",
    );
  });
});
