import { Hono } from "hono";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createLudoCronRoutes } from "./cron-routes";
import { InMemoryLudoEconomyStore } from "./economy-store";
import { FirestoreMatchViewCleaner, type MatchViewCleaner } from "./firestore-match-view-cleanup";
import {
  FirestoreMatchViewPublisher,
  LUDO_TERMINAL_VIEW_GRACE_MS,
} from "./firestore-match-view-publisher";
import { FakeFirestore } from "./firestore-test-support";
import { tableGame } from "./friend-test-support";
import { createTicket } from "./matchmaking-service";
import { InMemoryLudoStore } from "./memory-store";
import { createMatch, joinMatch } from "./service";
import { advanceMatch, sweepTimeouts } from "./sweep";

// These suites exercise the coin-stake machinery itself (escrow, payout,
// refund, forfeit), which sits behind the `coinTablesEnabled` flag (off by
// default for v1). Turn the flag on for the whole file; the flag-off
// behaviour is covered in `coin-tables-flag.test.ts`.
vi.mock("./economy-config", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./economy-config")>();
  return {
    ...actual,
    getEconomyConfig: (version?: number) => ({
      ...actual.getEconomyConfig(version),
      coinTablesEnabled: true,
    }),
  };
});

const ENVIRONMENT = "debug" as const;
const CRON_SECRET = "test-cron-secret";

let matchCounter = 0;

async function createActiveTwoSeatMatch(store: InMemoryLudoStore): Promise<string> {
  const suffix = matchCounter++;
  const created = await createMatch(
    store,
    ENVIRONMENT,
    { subject: `alice-${suffix}`, mode: "classic", seats: 2, idempotencyKey: `create-${suffix}` },
    "direct",
  );
  const matchId = created.matchState.matchId;
  await joinMatch(store, ENVIRONMENT, {
    subject: `bob-${suffix}`,
    matchId,
    idempotencyKey: `join-${suffix}`,
  });
  return matchId;
}

async function expireDeadline(store: InMemoryLudoStore, matchId: string): Promise<void> {
  await store.transact(ENVIRONMENT, async (state) => {
    const row = state.matches.find((m) => m.matchId === matchId);
    if (row) row.turnDeadlineAt = new Date(Date.now() - 60_000).toISOString();
    return undefined;
  });
}

function harness(store: InMemoryLudoStore, cronSecret: string | undefined = CRON_SECRET) {
  const app = new Hono();
  app.route("/games/ludo/cron", createLudoCronRoutes({ store, cronSecret }));
  return app;
}

describe("Ludo cron sweeper route", () => {
  it("sweeps an expired match and applies the timeout transition", async () => {
    const store = new InMemoryLudoStore();
    const matchId = await createActiveTwoSeatMatch(store);
    await expireDeadline(store, matchId);

    const app = harness(store);
    const response = await app.request("/games/ludo/cron/sweep-timeouts", {
      headers: { Authorization: `Bearer ${CRON_SECRET}` },
    });
    expect(response.status).toBe(200);
    const body = (await response.json()) as { swept: Record<string, number> };
    expect(body.swept[ENVIRONMENT]).toBe(1);

    const row = store.snapshot(ENVIRONMENT).matches.find((m) => m.matchId === matchId);
    expect(row?.currentTurnSeat).toBe(1);
    const events = store.snapshot(ENVIRONMENT).events.filter((e) => e.matchId === matchId);
    expect(events.map((e) => e.eventType)).toEqual(["turn_timed_out"]);
  });

  it("leaves a non-expired match untouched", async () => {
    const store = new InMemoryLudoStore();
    const matchId = await createActiveTwoSeatMatch(store);

    const app = harness(store);
    const response = await app.request("/games/ludo/cron/sweep-timeouts", {
      headers: { Authorization: `Bearer ${CRON_SECRET}` },
    });
    const body = (await response.json()) as { swept: Record<string, number> };
    expect(body.swept[ENVIRONMENT]).toBe(0);

    const row = store.snapshot(ENVIRONMENT).matches.find((m) => m.matchId === matchId);
    expect(row?.currentTurnSeat).toBe(0);
    const events = store.snapshot(ENVIRONMENT).events.filter((e) => e.matchId === matchId);
    expect(events).toHaveLength(0);
  });

  it("rejects a missing Authorization header", async () => {
    const store = new InMemoryLudoStore();
    const app = harness(store);
    const response = await app.request("/games/ludo/cron/sweep-timeouts");
    expect(response.status).toBe(401);
  });

  it("rejects an incorrect CRON_SECRET", async () => {
    const store = new InMemoryLudoStore();
    const app = harness(store);
    const response = await app.request("/games/ludo/cron/sweep-timeouts", {
      headers: { Authorization: "Bearer wrong-secret" },
    });
    expect(response.status).toBe(401);
  });

  it("fails closed when CRON_SECRET is not configured, even with a matching-looking header", async () => {
    const store = new InMemoryLudoStore();
    const app = harness(store, undefined);
    const response = await app.request("/games/ludo/cron/sweep-timeouts", {
      headers: { Authorization: "Bearer undefined" },
    });
    expect(response.status).toBe(401);
  });

  it("is idempotent: sweeping an already-swept match twice does not duplicate turn_timed_out events", async () => {
    const store = new InMemoryLudoStore();
    const matchId = await createActiveTwoSeatMatch(store);
    await expireDeadline(store, matchId);

    const app = harness(store);
    await app.request("/games/ludo/cron/sweep-timeouts", {
      headers: { Authorization: `Bearer ${CRON_SECRET}` },
    });
    const secondResponse = await app.request("/games/ludo/cron/sweep-timeouts", {
      headers: { Authorization: `Bearer ${CRON_SECRET}` },
    });
    const secondBody = (await secondResponse.json()) as { swept: Record<string, number> };
    // The first sweep already reset the (new current seat's) deadline into
    // the future, so the second sweep finds nothing left to do.
    expect(secondBody.swept[ENVIRONMENT]).toBe(0);

    const events = store.snapshot(ENVIRONMENT).events.filter((e) => e.matchId === matchId);
    expect(events.map((e) => e.eventType)).toEqual(["turn_timed_out"]);
  });

  it("supports POST as well as GET, matching Vercel Cron's invocation", async () => {
    const store = new InMemoryLudoStore();
    const matchId = await createActiveTwoSeatMatch(store);
    await expireDeadline(store, matchId);
    const app = harness(store);
    const response = await app.request("/games/ludo/cron/sweep-timeouts", {
      method: "POST",
      headers: { Authorization: `Bearer ${CRON_SECRET}` },
    });
    expect(response.status).toBe(200);
  });

  it("bounds the number of matches processed per invocation to LUDO_SWEEP_BATCH_LIMIT", async () => {
    const store = new InMemoryLudoStore();
    const { LUDO_SWEEP_BATCH_LIMIT } = await import("./service");
    const matchIds: string[] = [];
    for (let i = 0; i < LUDO_SWEEP_BATCH_LIMIT + 3; i++) {
      const matchId = await createActiveTwoSeatMatch(store);
      await expireDeadline(store, matchId);
      matchIds.push(matchId);
    }

    const app = harness(store);
    const response = await app.request("/games/ludo/cron/sweep-timeouts", {
      headers: { Authorization: `Bearer ${CRON_SECRET}` },
    });
    const body = (await response.json()) as { swept: Record<string, number> };
    expect(body.swept[ENVIRONMENT]).toBe(LUDO_SWEEP_BATCH_LIMIT);
  });

  it("forms coin-tier matchmaking matches using the injected economy store (LOG2)", async () => {
    const store = new InMemoryLudoStore();
    const economyStore = new InMemoryLudoEconomyStore();
    for (const subject of ["alice", "bob"]) {
      await economyStore.appendLedgerEntry(ENVIRONMENT, {
        subject,
        currency: "coins",
        delta: 5000,
        reason: "starter_grant",
        idempotencyKey: `grant:${subject}`,
        now: new Date().toISOString(),
      });
      await createTicket(store, ENVIRONMENT, {
        subject,
        mode: "quick",
        seatTarget: 2,
        idempotencyKey: `k-${subject}`,
        coinTier: "low",
      });
    }

    const app = new Hono();
    app.route(
      "/games/ludo/cron",
      createLudoCronRoutes({ store, cronSecret: CRON_SECRET, economyStore }),
    );
    const response = await app.request("/games/ludo/cron/sweep-timeouts", {
      headers: { Authorization: `Bearer ${CRON_SECRET}` },
    });
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      matchmaking: Record<string, { matched: number; failed: number }>;
      failures: unknown[];
    };
    expect(body.matchmaking[ENVIRONMENT]).toMatchObject({ matched: 1, failed: 0 });
    expect(body.failures).toEqual([]);
    const tickets = store.snapshot(ENVIRONMENT).matchmakingTickets;
    expect(tickets.every((t) => t.status === "matched")).toBe(true);
    const escrow = await economyStore.getEscrow(ENVIRONMENT, tickets[0].matchedMatchId as string);
    expect(escrow?.status).toBe("held");
  });

  it("isolates a failing stage so later stages and environments still run", async () => {
    const store = new InMemoryLudoStore();
    const failingStore = new Proxy(store, {
      get(target, property, receiver) {
        if (property === "read") {
          return async (environment: string, operation: (state: never) => Promise<unknown>) => {
            if (environment === ENVIRONMENT) throw new Error("simulated read outage");
            return target.read(environment as never, operation as never);
          };
        }
        return Reflect.get(target, property, receiver);
      },
    });
    const app = new Hono();
    app.route(
      "/games/ludo/cron",
      createLudoCronRoutes({ store: failingStore, cronSecret: CRON_SECRET }),
    );
    const response = await app.request("/games/ludo/cron/sweep-timeouts", {
      headers: { Authorization: `Bearer ${CRON_SECRET}` },
    });
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      rooms: Record<string, { expired: number }>;
      failures: Array<{ environment: string; stage: string }>;
    };
    // The rooms sweep only uses `transact`, so it still ran for every environment.
    expect(Object.keys(body.rooms).sort()).toEqual(["debug", "production", "staging"]);
    expect(body.failures.some((f) => f.environment === ENVIRONMENT)).toBe(true);
    expect(body.failures.every((f) => f.environment === ENVIRONMENT)).toBe(true);
  });

  describe("cleanup of terminal matches' Firestore mirrors", () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    async function sweep(app: Hono) {
      const response = await app.request("/games/ludo/cron/sweep-timeouts", {
        headers: { Authorization: `Bearer ${CRON_SECRET}` },
      });
      expect(response.status).toBe(200);
      return (await response.json()) as {
        matchViews: Record<string, { deleted: number; failed: number }>;
        failures: Array<{ environment: string; stage: string }>;
      };
    }

    function cronApp(store: InMemoryLudoStore, matchViewCleaner: MatchViewCleaner): Hono {
      const app = new Hono();
      app.route(
        "/games/ludo/cron",
        createLudoCronRoutes({ store, cronSecret: CRON_SECRET, matchViewCleaner }),
      );
      return app;
    }

    it("runs the cleaner once per environment and reports its result", async () => {
      const sweepTerminal = vi.fn(async () => ({ deleted: 2, failed: 0 }));
      const body = await sweep(cronApp(new InMemoryLudoStore(), { sweepTerminal }));
      expect(sweepTerminal.mock.calls.map((call) => (call as unknown[])[0]).sort()).toEqual([
        "debug",
        "production",
        "staging",
      ]);
      expect(body.matchViews[ENVIRONMENT]).toEqual({ deleted: 2, failed: 0 });
      expect(body.failures).toEqual([]);
    });

    it("reports a throwing cleaner as a failed stage without skipping the other environments", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const sweepTerminal = vi.fn(async (environment: string) => {
        if (environment === "debug") throw new Error("firestore down");
        return { deleted: 1, failed: 0 };
      });
      const body = await sweep(
        cronApp(new InMemoryLudoStore(), { sweepTerminal } as MatchViewCleaner),
      );
      expect(body.failures).toEqual([{ environment: "debug", stage: "cleanup_match_views" }]);
      expect(body.matchViews.staging).toEqual({ deleted: 1, failed: 0 });
      expect(body.matchViews.production).toEqual({ deleted: 1, failed: 0 });
    });

    it("reports matches the cleaner could not remove", async () => {
      const body = await sweep(
        cronApp(new InMemoryLudoStore(), {
          sweepTerminal: async () => ({ deleted: 0, failed: 3 }),
        }),
      );
      expect(body.failures.map((f) => f.stage)).toEqual([
        "cleanup_match_views",
        "cleanup_match_views",
        "cleanup_match_views",
      ]);
    });

    it("removes a finished match's mirror and access documents after the grace period", async () => {
      const store = new InMemoryLudoStore();
      const firestore = new FakeFirestore();
      const t0 = Date.parse("2026-03-01T12:00:00.000Z");
      let now = t0;
      const publisher = new FirestoreMatchViewPublisher(firestore, () => now);
      const view = {
        matchId: "m1",
        environment: ENVIRONMENT,
        matchState: {
          matchId: "m1",
          environment: ENVIRONMENT,
          mode: "quick" as const,
          status: "finished" as const,
          players: [
            { seat: 0, subject: "uid-a", color: "red" as const, tokens: [], captureCount: 0 },
            { seat: 1, subject: "uid-b", color: "green" as const, tokens: [], captureCount: 0 },
          ],
          currentPlayerIndex: 0,
          phase: "finished" as const,
          currentRoll: null,
          consecutiveSixes: 0,
          winnerOrder: [0, 1],
          deadlineAt: null,
          updatedAt: new Date(t0).toISOString(),
        },
        recentEvents: [],
        publishedAt: new Date(t0).toISOString(),
      };
      await publisher.publish("ludo", ENVIRONMENT, "m1", view);
      const app = cronApp(store, new FirestoreMatchViewCleaner(firestore, () => now));
      const docsBefore = firestore.docs.size;
      expect(docsBefore).toBe(4); // match, two access documents, marker

      // Inside the grace period the final snapshot and the access documents stay readable.
      now = t0 + LUDO_TERMINAL_VIEW_GRACE_MS - 1;
      expect((await sweep(app)).matchViews[ENVIRONMENT]).toEqual({ deleted: 0, failed: 0 });
      expect(firestore.docs.size).toBe(docsBefore);

      now = t0 + LUDO_TERMINAL_VIEW_GRACE_MS + 1;
      expect((await sweep(app)).matchViews[ENVIRONMENT]).toEqual({ deleted: 1, failed: 0 });
      expect(firestore.docs.size).toBe(0);
    });
  });
});

it("pauses before a stale table bot callback and ignores repeated advances", async () => {
  const store = new InMemoryLudoStore();
  const g = await tableGame(store);
  await g.act(1, "bot", (await g.leave(0)).matchState.friendControls?.electorate, 0);
  await store.transact("debug", async (s) => {
    s.matches[0].createdAt = new Date(0).toISOString();
    s.matches[0].updatedAt = new Date(0).toISOString();
    const p = s.matches[0].friendPause;
    if (p) p.seen[1] = 0;
  });
  expect(await sweepTimeouts(store, "debug")).toBe(1);
  expect((await g.read()).friendControls?.away).toEqual([1]);
  expect((await advanceMatch(store, "debug", g.matchId)).applied).toBe(false);
  expect(await store.read("debug", async (s) => s.events)).toHaveLength(0);
});
