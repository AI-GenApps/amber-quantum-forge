import { describe, expect, it } from "vitest";
import { ludoDeadlineKey } from "./deadlines";
import { createLudoMatchAdapter } from "./match-adapter";
import {
  createTicket,
  LUDO_MATCHMAKING_LOCK,
  LUDO_MATCHMAKING_TICKET_TTL_MS,
} from "./matchmaking-service";
import { InMemoryLudoStore } from "./memory-store";
import { createRoom } from "./room-service";
import { seatPublicId } from "./seat-identity";

const ENVIRONMENT = "debug" as const;

async function ageTicket(store: InMemoryLudoStore, ticketId: string, ageMs: number) {
  await store.transact(ENVIRONMENT, async (state) => {
    const row = state.matchmakingTickets.find((t) => t.ticketId === ticketId);
    if (row) {
      row.createdAt = new Date(Date.now() - ageMs).toISOString();
      row.expiresAt = new Date(
        Date.parse(row.createdAt) + LUDO_MATCHMAKING_TICKET_TTL_MS,
      ).toISOString();
    }
    return undefined;
  });
}

function adapterFor(store: InMemoryLudoStore) {
  return createLudoMatchAdapter({ store, dependencies: {} });
}

async function searchingTicket(store: InMemoryLudoStore, subject = "alice") {
  const { ticket } = await createTicket(store, ENVIRONMENT, {
    subject,
    mode: "classic",
    seatTarget: 2,
    idempotencyKey: `k-${subject}`,
  });
  return ticket;
}

describe("ludo match adapter: ticket deadlines", () => {
  it("writes a ticket deadline when a free ticket is created and clears it on cancel", async () => {
    const store = new InMemoryLudoStore();
    const ticket = await searchingTicket(store);
    const rows = store.deadlines.all();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      gameId: "ludo",
      kind: "ticket",
      id: `${ENVIRONMENT}:${ticket.ticketId}`,
    });
    // Free tickets fall due for bot-fill well before they expire.
    expect(Date.parse(rows[0].dueAt)).toBeLessThan(Date.now() + 40_000);
    expect(store.telemetry.named("ticket_created")).toHaveLength(1);

    await store.transact(ENVIRONMENT, async (state) => {
      const row = state.matchmakingTickets.find((t) => t.ticketId === ticket.ticketId);
      if (row) row.status = "cancelled";
      return undefined;
    });
    expect(store.deadlines.all()).toHaveLength(0);
    expect(store.telemetry.named("ticket_cancelled")).toHaveLength(1);
  });

  it("advance before the bot-fill wait reports the same deadline and does nothing", async () => {
    const store = new InMemoryLudoStore();
    const ticket = await searchingTicket(store);
    const adapter = adapterFor(store);
    const key = ludoDeadlineKey(ENVIRONMENT, "ticket", ticket.ticketId);
    const result = await adapter.advance(key, new Date().toISOString());
    expect(result.next?.id).toBe(key.id);
    expect(store.snapshot(ENVIRONMENT).matches).toHaveLength(0);
  });

  it("advance past the bot-fill wait creates a bot-filled match with a persona and a match deadline", async () => {
    const store = new InMemoryLudoStore();
    const ticket = await searchingTicket(store);
    await ageTicket(store, ticket.ticketId, 40_000);
    const adapter = adapterFor(store);
    const key = ludoDeadlineKey(ENVIRONMENT, "ticket", ticket.ticketId);
    const result = await adapter.advance(key, new Date().toISOString());
    expect(!result.next || result.next.kind === "ticket").toBe(true);

    const state = store.snapshot(ENVIRONMENT);
    expect(state.matches).toHaveLength(1);
    const bot = state.players.find((p) => p.isBot);
    expect(bot?.persona?.name).toBeTruthy();
    expect(bot?.persona?.avatarId).toBeTruthy();
    expect(store.telemetry.named("bot_filled")).toHaveLength(1);
    expect(
      store.telemetry.named("matched").length + store.telemetry.named("match_started").length,
    ).toBeGreaterThan(0);
    // The ticket's deadline is gone and the active match has its own.
    const deadlines = store.deadlines.all();
    expect(deadlines.some((d) => d.kind === "ticket")).toBe(false);
    expect(deadlines.some((d) => d.kind === "match")).toBe(true);
  });

  it("advance expires an overdue ticket and records ticket_expired", async () => {
    const store = new InMemoryLudoStore();
    const ticket = await searchingTicket(store);
    const adapter = adapterFor(store);
    const key = ludoDeadlineKey(ENVIRONMENT, "ticket", ticket.ticketId);
    const later = new Date(Date.now() + LUDO_MATCHMAKING_TICKET_TTL_MS + 1000).toISOString();
    const result = await adapter.advance(key, later);
    expect(result.next).toBeNull();
    expect(store.snapshot(ENVIRONMENT).matchmakingTickets[0].status).toBe("expired");
    expect(store.telemetry.named("ticket_expired")).toHaveLength(1);
    expect(store.deadlines.all()).toHaveLength(0);
  });

  it("keeps a short retry deadline when a sweep holds the lock and the ticket cannot be expired", async () => {
    const store = new InMemoryLudoStore();
    const ticket = await searchingTicket(store);
    const adapter = adapterFor(store);
    const key = ludoDeadlineKey(ENVIRONMENT, "ticket", ticket.ticketId);
    const laterMs = Date.now() + LUDO_MATCHMAKING_TICKET_TTL_MS + 1000;
    const result = await store.tryWithLock(ENVIRONMENT, LUDO_MATCHMAKING_LOCK, () =>
      adapter.advance(key, new Date(laterMs).toISOString()),
    );
    if (!result.acquired) throw new Error("test lock was not acquired");
    expect(result.value.next).not.toBeNull();
    expect(Date.parse(result.value.next?.dueAt ?? "")).toBeGreaterThan(laterMs);
    expect(store.snapshot(ENVIRONMENT).matchmakingTickets[0].status).toBe("searching");
  });

  it("ignores a deadline id it did not write", async () => {
    const adapter = adapterFor(new InMemoryLudoStore());
    const result = await adapter.advance(
      { gameId: "ludo", kind: "ticket", id: "not-an-environment-id" },
      new Date().toISOString(),
    );
    expect(result).toEqual({ next: null });
  });
});

describe("ludo match adapter: matches", () => {
  async function activeBotMatch(store: InMemoryLudoStore) {
    const ticket = await searchingTicket(store);
    await ageTicket(store, ticket.ticketId, 40_000);
    await adapterFor(store).advance(
      ludoDeadlineKey(ENVIRONMENT, "ticket", ticket.ticketId),
      new Date().toISOString(),
    );
    return store.snapshot(ENVIRONMENT).matches[0];
  }

  it("keeps a match deadline whose version is the row revision, and moves on after advancing", async () => {
    const store = new InMemoryLudoStore();
    const match = await activeBotMatch(store);
    const before = store.deadlines.all().find((d) => d.kind === "match");
    expect(before?.id).toBe(`${ENVIRONMENT}:${match.matchId}`);
    expect(before?.version).toBe(match.revision);

    // Advancing before the deadline is a no-op that reports the same deadline.
    const adapter = adapterFor(store);
    const early = await adapter.advance(
      ludoDeadlineKey(ENVIRONMENT, "match", match.matchId),
      new Date(Date.now() - 1000).toISOString(),
    );
    expect(early.next?.version).toBe(match.revision);
  });

  it("clears the match deadline when the match is finished", async () => {
    const store = new InMemoryLudoStore();
    const match = await activeBotMatch(store);
    await store.transact(ENVIRONMENT, async (state) => {
      const row = state.matches.find((m) => m.matchId === match.matchId);
      if (row) {
        row.status = "finished";
        row.revision += 1;
      }
      return undefined;
    });
    expect(store.deadlines.all().some((d) => d.kind === "match")).toBe(false);
    expect(store.telemetry.named("match_ended")).toHaveLength(1);
  });

  it("records the bot difficulty and who won on the match_ended event of a bot match", async () => {
    const finish = async (winnerSeat: number) => {
      const store = new InMemoryLudoStore();
      const match = await activeBotMatch(store);
      await store.transact(ENVIRONMENT, async (state) => {
        const row = state.matches.find((m) => m.matchId === match.matchId);
        if (!row) throw new Error("match missing");
        row.status = "finished";
        row.revision += 1;
        state.events.push({
          matchId: match.matchId,
          environment: ENVIRONMENT,
          sequence: state.events.length,
          eventType: "match_finished",
          payload: { type: "matchFinished", winner_order: [winnerSeat, 1 - winnerSeat] },
          createdAt: new Date().toISOString(),
        });
        return undefined;
      });
      const [ended] = store.telemetry.named("match_ended");
      const humanSeat = store
        .snapshot(ENVIRONMENT)
        .players.find((p) => p.matchId === match.matchId && !p.isBot)?.seat;
      return { ended, humanSeat };
    };

    const humanSeat = (await finish(0)).humanSeat as number;
    const humanWins = await finish(humanSeat);
    expect(humanWins.ended).toMatchObject({
      reason: "completed",
      subjectKind: "human",
      meta: { botSeats: 1, humanWon: true, botDifficulty: "medium" },
    });
    const botWins = await finish(1 - humanSeat);
    expect(botWins.ended).toMatchObject({ meta: { botSeats: 1, humanWon: false } });
  });

  it("leaves bot outcome meta off a match without a bot seat", async () => {
    const store = new InMemoryLudoStore();
    const match = await activeBotMatch(store);
    await store.transact(ENVIRONMENT, async (state) => {
      for (const p of state.players) if (p.matchId === match.matchId) p.isBot = false;
      const row = state.matches.find((m) => m.matchId === match.matchId);
      if (row) {
        row.status = "finished";
        row.revision += 1;
      }
      return undefined;
    });
    const [ended] = store.telemetry.named("match_ended");
    expect(ended?.meta).toMatchObject({ botSeats: 0 });
    expect(ended?.meta).not.toHaveProperty("humanWon");
    expect(ended?.meta).not.toHaveProperty("botDifficulty");
  });

  it("records afk_takeover as a bot action and match events as human with the bot seat count", async () => {
    const store = new InMemoryLudoStore();
    const match = await activeBotMatch(store);
    // The server takes over the human seat after repeated missed turns.
    await store.transact(ENVIRONMENT, async (state) => {
      const seat = state.players.find((p) => p.matchId === match.matchId && p.subject === "alice");
      if (seat) {
        seat.isBot = true;
        seat.botDifficulty = "medium";
      }
      return undefined;
    });
    const takeovers = store.telemetry.named("afk_takeover");
    expect(takeovers).toHaveLength(1);
    expect(takeovers[0]).toMatchObject({ subjectKind: "bot", matchId: match.matchId });
    // A match with bot seats is still recorded as a human match; `meta.botSeats` carries the count.
    const started = store.telemetry.named("match_started");
    expect(started).toHaveLength(1);
    expect(started[0]).toMatchObject({ subjectKind: "human", meta: { botSeats: 1 } });
  });

  it("labels a human-only match that ends after an AFK takeover as takeover, not as a bot-fill difficulty", async () => {
    const finish = async (winnerIsTakenOverSeat: boolean) => {
      const store = new InMemoryLudoStore();
      const match = await activeBotMatch(store);
      // Make the table human-only: the matchmaking bot seat becomes a second human.
      await store.transact(ENVIRONMENT, async (state) => {
        const bot = state.players.find((p) => p.matchId === match.matchId && p.isBot);
        if (!bot) throw new Error("bot seat missing");
        bot.subject = "bob";
        bot.isBot = false;
        bot.botDifficulty = null;
        return undefined;
      });
      // The server takes over alice's seat the way the sweep does: it stores `medium`.
      const takenOverSeat = await store.transact(ENVIRONMENT, async (state) => {
        const alice = state.players.find(
          (p) => p.matchId === match.matchId && p.subject === "alice",
        );
        if (!alice) throw new Error("alice seat missing");
        alice.isBot = true;
        alice.botDifficulty = "medium";
        return alice.seat;
      });
      const winnerSeat = winnerIsTakenOverSeat ? takenOverSeat : 1 - takenOverSeat;
      await store.transact(ENVIRONMENT, async (state) => {
        const row = state.matches.find((m) => m.matchId === match.matchId);
        if (!row) throw new Error("match missing");
        row.status = "finished";
        row.revision += 1;
        state.events.push({
          matchId: match.matchId,
          environment: ENVIRONMENT,
          sequence: state.events.length,
          eventType: "match_finished",
          payload: { type: "matchFinished", winner_order: [winnerSeat, 1 - winnerSeat] },
          createdAt: new Date().toISOString(),
        });
        return undefined;
      });
      return store.telemetry.named("match_ended")[0];
    };

    expect((await finish(false))?.meta).toMatchObject({
      botSeats: 1,
      botDifficulty: "takeover",
      humanWon: true,
    });
    // The server plays a taken-over seat, so its win is a bot win.
    expect((await finish(true))?.meta).toMatchObject({
      botDifficulty: "takeover",
      humanWon: false,
    });
  });

  it("authorizeRelay returns the opaque seat id, never the uid, and rejects strangers", async () => {
    const store = new InMemoryLudoStore();
    const match = await activeBotMatch(store);
    const adapter = adapterFor(store);
    const access = await adapter.authorizeRelay?.("alice", match.matchId);
    expect(access).toEqual({ sub: seatPublicId(match.matchId, 0), seat: 0 });
    expect(access?.sub).not.toContain("alice");
    expect(await adapter.authorizeRelay?.("mallory", match.matchId)).toBeNull();
    expect(
      await adapter.authorizeRelay?.("alice", "00000000-0000-0000-0000-000000000000"),
    ).toBeNull();
  });
});

describe("ludo match adapter: rooms", () => {
  it("writes a room deadline, and advancing past it removes the unfilled room", async () => {
    const store = new InMemoryLudoStore();
    const { room } = await createRoom(store, ENVIRONMENT, {
      subject: "alice",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "room-k1",
    });
    const rows = store.deadlines.all();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: "room", id: `${ENVIRONMENT}:${room.roomCode}` });

    const adapter = adapterFor(store);
    const key = ludoDeadlineKey(ENVIRONMENT, "room", room.roomCode);
    const early = await adapter.advance(key, new Date().toISOString());
    expect(early.next?.id).toBe(key.id);
    expect(store.snapshot(ENVIRONMENT).rooms).toHaveLength(1);

    const late = await adapter.advance(
      key,
      new Date(Date.parse(rows[0].dueAt) + 1000).toISOString(),
    );
    expect(late.next).toBeNull();
    expect(store.snapshot(ENVIRONMENT).rooms).toHaveLength(0);
    expect(store.deadlines.all()).toHaveLength(0);
  });
});
