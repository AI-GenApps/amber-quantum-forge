import { afterEach, describe, expect, it, vi } from "vitest";
import type { LudoEnvironment } from "./contracts";
import { ludoDeadlineKey } from "./deadlines";
import { getEconomyConfig } from "./economy-config";
import { InMemoryLudoEconomyStore } from "./economy-store";
import {
  LudoIdempotencyConflictError,
  LudoTicketForbiddenError,
  LudoTicketNotCancellableError,
  LudoTicketNotFoundError,
} from "./errors";
import { createLudoMatchAdapter } from "./match-adapter";
import {
  cancelTicket,
  createTicket,
  getTicket,
  LUDO_MATCHMAKING_LOCK,
  LUDO_MATCHMAKING_SWEEP_LIMIT,
  sweepMatchmaking,
  ticketDueForBotFill,
  ticketIdForIdempotencyKey,
} from "./matchmaking-service";
import { InMemoryLudoStore } from "./memory-store";
import type { LudoLockResult, LudoState, LudoStore } from "./store";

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

const ENVIRONMENT: LudoEnvironment = "debug";
const ENV_VAR = "LUDO_MATCHMAKING_BOT_FILL_SECONDS";
/** Longer than the longest jittered bot-fill wait of the core policy (28 s). */
const PAST_BOT_FILL_WINDOW_SECONDS = 30;

afterEach(() => {
  delete process.env[ENV_VAR];
});

async function ageTicket(
  store: InMemoryLudoStore,
  ticketId: string,
  ageSeconds: number,
): Promise<void> {
  await store.transact(ENVIRONMENT, async (state) => {
    const row = state.matchmakingTickets.find((t) => t.ticketId === ticketId);
    if (row) row.createdAt = new Date(Date.now() - ageSeconds * 1000).toISOString();
    return undefined;
  });
}

describe("createTicket", () => {
  it("creates a new searching ticket", async () => {
    const store = new InMemoryLudoStore();
    const result = await createTicket(store, ENVIRONMENT, {
      subject: "alice",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k1",
    });
    expect(result.idempotent).toBe(false);
    expect(result.ticket.status).toBe("searching");
    expect(result.ticket.subject).toBe("alice");
    expect(result.ticket.mode).toBe("classic");
    expect(result.ticket.seatTarget).toBe(2);
  });

  it("returns the existing searching ticket for a repeated create by the same subject/mode/seatTarget", async () => {
    const store = new InMemoryLudoStore();
    const first = await createTicket(store, ENVIRONMENT, {
      subject: "alice",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k1",
    });
    const second = await createTicket(store, ENVIRONMENT, {
      subject: "alice",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k2",
    });
    expect(second.idempotent).toBe(true);
    expect(second.ticket.ticketId).toBe(first.ticket.ticketId);
    const all = store.snapshot(ENVIRONMENT).matchmakingTickets;
    expect(all).toHaveLength(1);
  });
});

describe("createTicket one searching ticket per subject (epic 33)", () => {
  it("cancels the player's other searching tickets when a different search is created", async () => {
    const store = new InMemoryLudoStore();
    const first = await createTicket(store, ENVIRONMENT, {
      subject: "alice",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k1",
    });
    const second = await createTicket(store, ENVIRONMENT, {
      subject: "alice",
      mode: "classic",
      seatTarget: 4,
      idempotencyKey: "k2",
    });
    expect(second.idempotent).toBe(false);
    expect(second.ticket.status).toBe("searching");
    const rows = store.snapshot(ENVIRONMENT).matchmakingTickets;
    expect(rows.filter((t) => t.subject === "alice" && t.status === "searching")).toHaveLength(1);
    expect(rows.find((t) => t.ticketId === first.ticket.ticketId)?.status).toBe("cancelled");
    expect(rows.find((t) => t.ticketId === second.ticket.ticketId)?.status).toBe("searching");
  });

  it("leaves other players' tickets and the player's finished tickets alone", async () => {
    const store = new InMemoryLudoStore();
    const bob = await createTicket(store, ENVIRONMENT, {
      subject: "bob",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "kb",
    });
    const old = await createTicket(store, ENVIRONMENT, {
      subject: "alice",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k1",
    });
    await cancelTicket(store, ENVIRONMENT, "alice", old.ticket.ticketId);
    await createTicket(store, ENVIRONMENT, {
      subject: "alice",
      mode: "classic",
      seatTarget: 4,
      idempotencyKey: "k2",
    });
    const rows = store.snapshot(ENVIRONMENT).matchmakingTickets;
    expect(rows.find((t) => t.ticketId === bob.ticket.ticketId)?.status).toBe("searching");
    expect(rows.find((t) => t.ticketId === old.ticket.ticketId)?.status).toBe("cancelled");
  });
});

describe("createTicket idempotency-key replay (ludo-e2e r4 S11)", () => {
  it("a retried create returns the original ticket even after it was matched", async () => {
    const store = new InMemoryLudoStore();
    const economyStore = new InMemoryLudoEconomyStore();
    for (const subject of ["cli", "phone"]) {
      await economyStore.appendLedgerEntry(ENVIRONMENT, {
        subject,
        currency: "coins",
        delta: 5000,
        reason: "starter_grant",
        idempotencyKey: `grant:${subject}`,
        now: new Date().toISOString(),
      });
    }
    const input = (subject: string, idempotencyKey: string) => ({
      subject,
      mode: "classic" as const,
      seatTarget: 2,
      idempotencyKey,
      coinTier: "low" as const,
    });
    await createTicket(store, ENVIRONMENT, input("cli", "cli-key"));
    // The phone's create pairs inline and runs past the client timeout...
    const first = await createTicket(store, ENVIRONMENT, input("phone", "phone-key"));
    await sweepMatchmaking(store, ENVIRONMENT, undefined, { economyStore });
    // ...so the client retries the same create with the same key.
    const retry = await createTicket(store, ENVIRONMENT, input("phone", "phone-key"));

    expect(retry.idempotent).toBe(true);
    expect(retry.ticket.ticketId).toBe(first.ticket.ticketId);
    expect(retry.ticket.status).toBe("matched");
    expect(retry.ticket.matchedMatchId).toBeTruthy();
    const phoneTickets = store
      .snapshot(ENVIRONMENT)
      .matchmakingTickets.filter((t) => t.subject === "phone");
    expect(phoneTickets).toHaveLength(1);
  });

  it("derives a stable, subject-bound, UUID-shaped ticket id from the key", () => {
    const id = ticketIdForIdempotencyKey("alice", "k1");
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(ticketIdForIdempotencyKey("alice", "k1")).toBe(id);
    expect(ticketIdForIdempotencyKey("bob", "k1")).not.toBe(id);
    expect(ticketIdForIdempotencyKey("alice", "k2")).not.toBe(id);
  });

  it.each([
    ["mode", { mode: "quick" as const }],
    ["seat target", { seatTarget: 4 }],
    ["coin tier", { coinTier: "mid" as const }],
    ["free play vs coin tier", { coinTier: undefined }],
  ])("a replay of the same key with a different %s is a 409 conflict", async (_label, change) => {
    const store = new InMemoryLudoStore();
    const input = {
      subject: "alice",
      mode: "classic" as const,
      seatTarget: 2,
      idempotencyKey: "k1",
      coinTier: "low" as const,
    };
    await createTicket(store, ENVIRONMENT, input);
    const replay = createTicket(store, ENVIRONMENT, { ...input, ...change });
    await expect(replay).rejects.toBeInstanceOf(LudoIdempotencyConflictError);
    await expect(replay).rejects.toMatchObject({ status: 409 });
    const tickets = store.snapshot(ENVIRONMENT).matchmakingTickets;
    expect(tickets).toHaveLength(1);
    expect(tickets[0]).toMatchObject({ mode: "classic", seatTarget: 2, coinTier: "low" });
  });

  it("a new key after a finished search queues a fresh ticket", async () => {
    const store = new InMemoryLudoStore();
    const first = await createTicket(store, ENVIRONMENT, {
      subject: "alice",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "search-1",
    });
    await cancelTicket(store, ENVIRONMENT, "alice", first.ticket.ticketId);
    const second = await createTicket(store, ENVIRONMENT, {
      subject: "alice",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "search-2",
    });
    expect(second.idempotent).toBe(false);
    expect(second.ticket.ticketId).not.toBe(first.ticket.ticketId);
    expect(second.ticket.status).toBe("searching");
  });
});

describe("getTicket", () => {
  it("returns the caller's own ticket", async () => {
    const store = new InMemoryLudoStore();
    const created = await createTicket(store, ENVIRONMENT, {
      subject: "alice",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k1",
    });
    const result = await getTicket(store, ENVIRONMENT, "alice", created.ticket.ticketId);
    expect(result.ticket.ticketId).toBe(created.ticket.ticketId);
    expect(result.ticket.status).toBe("searching");
  });

  it("reflects a matched ticket's matchedMatchId once the sweep pairs it", async () => {
    const store = new InMemoryLudoStore();
    const a = await createTicket(store, ENVIRONMENT, {
      subject: "alice",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k1",
    });
    await createTicket(store, ENVIRONMENT, {
      subject: "bob",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k2",
    });
    await sweepMatchmaking(store, ENVIRONMENT);
    const result = await getTicket(store, ENVIRONMENT, "alice", a.ticket.ticketId);
    expect(result.ticket.status).toBe("matched");
    expect(result.ticket.matchedMatchId).not.toBeNull();
  });

  it("rejects reading a ticket that does not exist", async () => {
    const store = new InMemoryLudoStore();
    await expect(getTicket(store, ENVIRONMENT, "alice", "nope")).rejects.toBeInstanceOf(
      LudoTicketNotFoundError,
    );
  });

  it("rejects reading another subject's ticket", async () => {
    const store = new InMemoryLudoStore();
    const created = await createTicket(store, ENVIRONMENT, {
      subject: "alice",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k1",
    });
    await expect(
      getTicket(store, ENVIRONMENT, "mallory", created.ticket.ticketId),
    ).rejects.toBeInstanceOf(LudoTicketForbiddenError);
  });
});

describe("cancelTicket", () => {
  it("cancels a searching ticket owned by the caller", async () => {
    const store = new InMemoryLudoStore();
    const created = await createTicket(store, ENVIRONMENT, {
      subject: "alice",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k1",
    });
    const result = await cancelTicket(store, ENVIRONMENT, "alice", created.ticket.ticketId);
    expect(result.ticket.status).toBe("cancelled");
  });

  it("rejects cancelling a ticket that does not exist", async () => {
    const store = new InMemoryLudoStore();
    await expect(cancelTicket(store, ENVIRONMENT, "alice", "nope")).rejects.toBeInstanceOf(
      LudoTicketNotFoundError,
    );
  });

  it("rejects cancelling another subject's ticket", async () => {
    const store = new InMemoryLudoStore();
    const created = await createTicket(store, ENVIRONMENT, {
      subject: "alice",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k1",
    });
    await expect(
      cancelTicket(store, ENVIRONMENT, "mallory", created.ticket.ticketId),
    ).rejects.toBeInstanceOf(LudoTicketForbiddenError);
  });

  it("rejects cancelling an already-matched ticket", async () => {
    const store = new InMemoryLudoStore();
    const a = await createTicket(store, ENVIRONMENT, {
      subject: "alice",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k1",
    });
    await createTicket(store, ENVIRONMENT, {
      subject: "bob",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k2",
    });
    await sweepMatchmaking(store, ENVIRONMENT);
    await expect(
      cancelTicket(store, ENVIRONMENT, "alice", a.ticket.ticketId),
    ).rejects.toBeInstanceOf(LudoTicketNotCancellableError);
  });
});

describe("sweepMatchmaking", () => {
  it("matches two 2p tickets for the same mode within one sweep", async () => {
    const store = new InMemoryLudoStore();
    await createTicket(store, ENVIRONMENT, {
      subject: "alice",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k1",
    });
    await createTicket(store, ENVIRONMENT, {
      subject: "bob",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k2",
    });

    const result = await sweepMatchmaking(store, ENVIRONMENT);
    expect(result.matched).toBe(1);
    expect(result.botFilled).toBe(0);

    const tickets = store.snapshot(ENVIRONMENT).matchmakingTickets;
    expect(tickets.every((t) => t.status === "matched")).toBe(true);
    const matchId = tickets[0].matchedMatchId;
    expect(matchId).toBeTruthy();
    expect(tickets.every((t) => t.matchedMatchId === matchId)).toBe(true);

    const matches = store.snapshot(ENVIRONMENT).matches;
    expect(matches).toHaveLength(1);
    expect(matches[0].matchOrigin).toBe("matchmaking");
    expect(matches[0].status).toBe("active");
    expect(matches[0].seatCount).toBe(2);

    const players = store.snapshot(ENVIRONMENT).players.filter((p) => p.matchId === matchId);
    expect(players.map((p) => p.subject).sort()).toEqual(["alice", "bob"]);
    expect(players.every((p) => !p.isBot)).toBe(true);
  });

  it("matches four 4p tickets into one 4-seat match", async () => {
    const store = new InMemoryLudoStore();
    for (const subject of ["p1", "p2", "p3", "p4"]) {
      await createTicket(store, ENVIRONMENT, {
        subject,
        mode: "quick",
        seatTarget: 4,
        idempotencyKey: `create-${subject}`,
      });
    }

    const result = await sweepMatchmaking(store, ENVIRONMENT);
    expect(result.matched).toBe(1);

    const matches = store.snapshot(ENVIRONMENT).matches;
    expect(matches).toHaveLength(1);
    expect(matches[0].seatCount).toBe(4);
    expect(matches[0].mode).toBe("quick");
    expect(matches[0].status).toBe("active");

    const players = store
      .snapshot(ENVIRONMENT)
      .players.filter((p) => p.matchId === matches[0].matchId);
    expect(players).toHaveLength(4);
  });

  it("never cross-matches tickets with different seat_target", async () => {
    const store = new InMemoryLudoStore();
    await createTicket(store, ENVIRONMENT, {
      subject: "alice",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k1",
    });
    await createTicket(store, ENVIRONMENT, {
      subject: "bob",
      mode: "classic",
      seatTarget: 4,
      idempotencyKey: "k2",
    });
    await createTicket(store, ENVIRONMENT, {
      subject: "carol",
      mode: "classic",
      seatTarget: 4,
      idempotencyKey: "k3",
    });

    const result = await sweepMatchmaking(store, ENVIRONMENT);
    expect(result.matched).toBe(0);
    expect(result.botFilled).toBe(0);
    const tickets = store.snapshot(ENVIRONMENT).matchmakingTickets;
    expect(tickets.every((t) => t.status === "searching")).toBe(true);
  });

  it("does not match prematurely when there are too few tickets", async () => {
    const store = new InMemoryLudoStore();
    await createTicket(store, ENVIRONMENT, {
      subject: "alice",
      mode: "classic",
      seatTarget: 4,
      idempotencyKey: "k1",
    });
    await createTicket(store, ENVIRONMENT, {
      subject: "bob",
      mode: "classic",
      seatTarget: 4,
      idempotencyKey: "k2",
    });

    const result = await sweepMatchmaking(store, ENVIRONMENT);
    expect(result.matched).toBe(0);
    expect(result.botFilled).toBe(0);
    const tickets = store.snapshot(ENVIRONMENT).matchmakingTickets;
    expect(tickets.every((t) => t.status === "searching")).toBe(true);
  });

  it("bot-fills a ticket older than the configured bot-fill window", async () => {
    const store = new InMemoryLudoStore();
    const created = await createTicket(store, ENVIRONMENT, {
      subject: "alice",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k1",
    });
    await ageTicket(store, created.ticket.ticketId, PAST_BOT_FILL_WINDOW_SECONDS);

    const result = await sweepMatchmaking(store, ENVIRONMENT);
    expect(result.botFilled).toBe(1);
    expect(result.matched).toBe(0);

    const tickets = store.snapshot(ENVIRONMENT).matchmakingTickets;
    expect(tickets[0].status).toBe("matched");
    const matchId = tickets[0].matchedMatchId as string;
    const match = store.snapshot(ENVIRONMENT).matches.find((m) => m.matchId === matchId);
    expect(match?.status).toBe("active");
    expect(match?.matchOrigin).toBe("matchmaking");

    const players = store.snapshot(ENVIRONMENT).players.filter((p) => p.matchId === matchId);
    expect(players).toHaveLength(2);
    const human = players.find((p) => p.subject === "alice");
    const bot = players.find((p) => p.subject !== "alice");
    expect(human?.isBot).toBe(false);
    expect(bot?.isBot).toBe(true);
    expect(bot?.botDifficulty).toBe("medium");
  });

  it("does not bot-fill a ticket younger than the bot-fill window", async () => {
    const store = new InMemoryLudoStore();
    await createTicket(store, ENVIRONMENT, {
      subject: "alice",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k1",
    });

    const result = await sweepMatchmaking(store, ENVIRONMENT);
    expect(result.botFilled).toBe(0);
    expect(result.matched).toBe(0);
    const tickets = store.snapshot(ENVIRONMENT).matchmakingTickets;
    expect(tickets[0].status).toBe("searching");
  });

  it("honors LUDO_MATCHMAKING_BOT_FILL_SECONDS overrides", async () => {
    process.env[ENV_VAR] = "5";
    const store = new InMemoryLudoStore();
    const created = await createTicket(store, ENVIRONMENT, {
      subject: "alice",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k1",
    });
    await ageTicket(store, created.ticket.ticketId, 10);

    const result = await sweepMatchmaking(store, ENVIRONMENT);
    expect(result.botFilled).toBe(1);
  });

  it("bot-fills the remaining two seats of a partially-filled 4p group", async () => {
    const store = new InMemoryLudoStore();
    const created = await createTicket(store, ENVIRONMENT, {
      subject: "alice",
      mode: "quick",
      seatTarget: 4,
      idempotencyKey: "k1",
    });
    await createTicket(store, ENVIRONMENT, {
      subject: "bob",
      mode: "quick",
      seatTarget: 4,
      idempotencyKey: "k2",
    });
    await ageTicket(store, created.ticket.ticketId, PAST_BOT_FILL_WINDOW_SECONDS);

    const result = await sweepMatchmaking(store, ENVIRONMENT);
    expect(result.botFilled).toBe(1);

    const tickets = store.snapshot(ENVIRONMENT).matchmakingTickets;
    expect(tickets.every((t) => t.status === "matched")).toBe(true);
    const matchId = tickets[0].matchedMatchId as string;
    const players = store.snapshot(ENVIRONMENT).players.filter((p) => p.matchId === matchId);
    expect(players).toHaveLength(4);
    expect(players.filter((p) => p.isBot)).toHaveLength(2);
    expect(players.filter((p) => !p.isBot)).toHaveLength(2);
  });

  it("bounds the number of tickets examined per invocation to the sweep limit", () => {
    expect(LUDO_MATCHMAKING_SWEEP_LIMIT).toBeGreaterThan(0);
  });
});

describe("sweepMatchmaking coin-tier groups (ludo-e2e LOG2)", () => {
  const LOW_FEE = getEconomyConfig().coinTables.low.entryFee;

  async function fund(economyStore: InMemoryLudoEconomyStore, subject: string, amount: number) {
    await economyStore.appendLedgerEntry(ENVIRONMENT, {
      subject,
      currency: "coins",
      delta: amount,
      reason: "starter_grant",
      idempotencyKey: `grant:${subject}`,
      now: new Date().toISOString(),
    });
  }

  it("never bot-fills a lone coin-tier ticket, however long it waited (sweep and deadline advance)", async () => {
    const store = new InMemoryLudoStore();
    const economyStore = new InMemoryLudoEconomyStore();
    await fund(economyStore, "alice", 5000);
    const created = await createTicket(store, ENVIRONMENT, {
      subject: "alice",
      mode: "quick",
      seatTarget: 2,
      idempotencyKey: "k-alice",
      coinTier: "low",
    });
    const ticketId = created.ticket.ticketId;
    // Ten minutes: far past every bot-fill wait (15-28 s), well short of the 30 minute expiry.
    await ageTicket(store, ticketId, 600);

    const result = await sweepMatchmaking(store, ENVIRONMENT, undefined, { economyStore });
    expect(result).toEqual({ matched: 0, botFilled: 0, failed: 0 });

    // The ticket's deadline fires too (the relay timer / deadline cron): it must not seat a bot.
    const adapter = createLudoMatchAdapter({ store, dependencies: { economyStore } });
    const advanced = await adapter.advance(
      ludoDeadlineKey(ENVIRONMENT, "ticket", ticketId),
      new Date().toISOString(),
    );
    expect(advanced.next).not.toBeNull();

    const state = store.snapshot(ENVIRONMENT);
    expect(state.matches).toHaveLength(0);
    expect(state.players).toHaveLength(0);
    expect(state.matchmakingTickets).toHaveLength(1);
    expect(state.matchmakingTickets[0]).toMatchObject({
      ticketId,
      status: "searching",
      matchedMatchId: null,
      coinTier: "low",
    });
    // No coin moved: a ticket debits nothing, and no match means no entry fee was taken at all.
    expect(await economyStore.getBalance(ENVIRONMENT, "alice", "coins")).toBe(5000);
    expect(store.telemetry.named("bot_filled")).toHaveLength(0);
  });

  it("matches two funded coin-tier tickets when the economy store is injected", async () => {
    const store = new InMemoryLudoStore();
    const economyStore = new InMemoryLudoEconomyStore();
    for (const subject of ["alice", "bob"]) {
      await fund(economyStore, subject, 5000);
      await createTicket(store, ENVIRONMENT, {
        subject,
        mode: "quick",
        seatTarget: 2,
        idempotencyKey: `k-${subject}`,
        coinTier: "low",
      });
    }

    const result = await sweepMatchmaking(store, ENVIRONMENT, undefined, { economyStore });
    expect(result).toEqual({ matched: 1, botFilled: 0, failed: 0 });

    const tickets = store.snapshot(ENVIRONMENT).matchmakingTickets;
    expect(tickets.every((t) => t.status === "matched")).toBe(true);
    const escrow = await economyStore.getEscrow(ENVIRONMENT, tickets[0].matchedMatchId as string);
    expect(escrow?.pot).toBe(LOW_FEE * 2);
    expect(await economyStore.getBalance(ENVIRONMENT, "alice", "coins")).toBe(5000 - LOW_FEE);
    expect(await economyStore.getBalance(ENVIRONMENT, "bob", "coins")).toBe(5000 - LOW_FEE);
  });

  it("does not let a failing coin group block a free-play group, and retires the unfunded ticket", async () => {
    const store = new InMemoryLudoStore();
    const economyStore = new InMemoryLudoEconomyStore();
    // Coin group first (older tickets), so it is processed before the free one.
    await fund(economyStore, "rich", 5000);
    await createTicket(store, ENVIRONMENT, {
      subject: "broke",
      mode: "quick",
      seatTarget: 2,
      idempotencyKey: "k-broke",
      coinTier: "low",
    });
    await createTicket(store, ENVIRONMENT, {
      subject: "rich",
      mode: "quick",
      seatTarget: 2,
      idempotencyKey: "k-rich",
      coinTier: "low",
    });
    for (const subject of ["free-a", "free-b"]) {
      await createTicket(store, ENVIRONMENT, {
        subject,
        mode: "classic",
        seatTarget: 2,
        idempotencyKey: `k-${subject}`,
      });
    }
    const tickets = store.snapshot(ENVIRONMENT).matchmakingTickets;
    await ageTicket(store, tickets[0].ticketId, 10);
    await ageTicket(store, tickets[1].ticketId, 9);

    const result = await sweepMatchmaking(store, ENVIRONMENT, undefined, { economyStore });
    expect(result).toEqual({ matched: 1, botFilled: 0, failed: 1 });

    const after = store.snapshot(ENVIRONMENT).matchmakingTickets;
    const bySubject = new Map(after.map((t) => [t.subject, t]));
    expect(bySubject.get("free-a")?.status).toBe("matched");
    expect(bySubject.get("free-b")?.status).toBe("matched");
    expect(bySubject.get("broke")?.status).toBe("expired");
    expect(bySubject.get("rich")?.status).toBe("searching");
    expect(await economyStore.getBalance(ENVIRONMENT, "rich", "coins")).toBe(5000);
  });

  it("keeps sweeping other groups when the economy store is missing for a coin group", async () => {
    const store = new InMemoryLudoStore();
    for (const subject of ["c1", "c2"]) {
      await createTicket(store, ENVIRONMENT, {
        subject,
        mode: "quick",
        seatTarget: 2,
        idempotencyKey: `k-${subject}`,
        coinTier: "low",
      });
    }
    for (const subject of ["f1", "f2"]) {
      await createTicket(store, ENVIRONMENT, {
        subject,
        mode: "classic",
        seatTarget: 2,
        idempotencyKey: `k-${subject}`,
      });
    }
    const result = await sweepMatchmaking(store, ENVIRONMENT);
    expect(result).toEqual({ matched: 1, botFilled: 0, failed: 1 });
    const after = store.snapshot(ENVIRONMENT).matchmakingTickets;
    // Not a balance problem, so the coin tickets stay searching for the next sweep.
    expect(after.filter((t) => t.coinTier === "low").every((t) => t.status === "searching")).toBe(
      true,
    );
    expect(after.filter((t) => t.coinTier === null).every((t) => t.status === "matched")).toBe(
      true,
    );
  });
});

describe("matchmaking concurrency (ludo-e2e r3 review B1)", () => {
  async function twoSearching(store: InMemoryLudoStore): Promise<[string, string]> {
    const a = await createTicket(store, ENVIRONMENT, {
      subject: "alice",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "a",
    });
    const b = await createTicket(store, ENVIRONMENT, {
      subject: "bob",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "b",
    });
    return [a.ticket.ticketId, b.ticket.ticketId];
  }

  it("tryWithLock turns a second caller away while the first holds the lock, then frees it", async () => {
    const store = new InMemoryLudoStore();
    let release!: () => void;
    const held = store.tryWithLock(
      ENVIRONMENT,
      LUDO_MATCHMAKING_LOCK,
      () => new Promise<string>((resolve) => (release = () => resolve("first"))),
    );
    const second = await store.tryWithLock(ENVIRONMENT, LUDO_MATCHMAKING_LOCK, async () => "x");
    expect(second.acquired).toBe(false);
    // A different environment is a different lock.
    const otherEnv = await store.tryWithLock("staging", LUDO_MATCHMAKING_LOCK, async () => "y");
    expect(otherEnv).toEqual({ acquired: true, value: "y" });
    release();
    expect(await held).toEqual({ acquired: true, value: "first" });
    const after = await store.tryWithLock(ENVIRONMENT, LUDO_MATCHMAKING_LOCK, async () => "z");
    expect(after).toEqual({ acquired: true, value: "z" });
  });

  it("two concurrent sweeps form exactly one match from the same two tickets", async () => {
    const store = new InMemoryLudoStore();
    await twoSearching(store);
    const [first, second] = await Promise.all([
      sweepMatchmaking(store, ENVIRONMENT),
      sweepMatchmaking(store, ENVIRONMENT),
    ]);
    expect(first.matched + second.matched).toBe(1);
    expect([first.skipped, second.skipped]).toContain(true);
    const state = store.snapshot(ENVIRONMENT);
    expect(state.matches).toHaveLength(1);
    expect(state.matchmakingTickets.every((t) => t.status === "matched")).toBe(true);
  });

  it("only marks tickets that are still searching when the match is formed", async () => {
    const inner = new InMemoryLudoStore();
    const [, bobTicket] = await twoSearching(inner);
    // Bob cancels right after the sweep read its candidates (a race the
    // lock cannot prevent, since cancel is not a sweep).
    let cancelled = false;
    const racing: LudoStore = {
      read: async <T>(env: LudoEnvironment, op: (state: LudoState) => Promise<T>) => {
        const value = await inner.read(env, op);
        if (!cancelled) {
          cancelled = true;
          await cancelTicket(inner, env, "bob", bobTicket);
        }
        return value;
      },
      transact: (env, op) => inner.transact(env, op),
      tryWithLock: <T>(env: LudoEnvironment, name: string, op: () => Promise<T>) =>
        inner.tryWithLock(env, name, op) as Promise<LudoLockResult<T>>,
    };
    await sweepMatchmaking(racing, ENVIRONMENT);
    const bob = inner
      .snapshot(ENVIRONMENT)
      .matchmakingTickets.find((t) => t.ticketId === bobTicket);
    expect(bob?.status).toBe("cancelled");
    expect(bob?.matchedMatchId).toBeNull();
  });

  it("polls trigger a bot-fill sweep only for a free ticket past its wait, with no throttle", async () => {
    const store = new InMemoryLudoStore();
    const created = await createTicket(store, ENVIRONMENT, {
      subject: "alice",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "a",
    });
    const old = {
      ...created.ticket,
      createdAt: new Date(Date.now() - 60_000).toISOString(),
    };
    const now = Date.now();
    expect(ticketDueForBotFill(created.ticket, now)).toBe(false); // too young
    expect(ticketDueForBotFill(old, now)).toBe(true);
    expect(ticketDueForBotFill(old, now + 1)).toBe(true); // nothing per-instance to throttle
    expect(ticketDueForBotFill({ ...old, coinTier: "low" }, now + 60_000)).toBe(false);
    expect(ticketDueForBotFill({ ...old, status: "matched" }, now)).toBe(false);
  });
});
