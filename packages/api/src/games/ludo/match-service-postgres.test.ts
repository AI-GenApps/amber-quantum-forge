import {
  and,
  db,
  eq,
  ludoMatchmakingTickets,
  ludoPlayers,
  ludoRooms,
  matchDeadlines,
  matchTelemetry,
} from "@repo/db";
import { describe, expect, it } from "vitest";
import { ludoDeadlineId } from "./deadlines";
import { DrizzleLudoStore } from "./drizzle-store";
import { createLudoMatchAdapter } from "./match-adapter";
import { cancelTicket, createTicket } from "./matchmaking-service";
import { createRoom, joinRoom } from "./room-service";
import { ludoTicketScope } from "./store";

/**
 * Epic 33 milestone 3 against a real PostgreSQL with migrations 0018 and 0019 applied: the
 * deadline row and telemetry are written in the same transaction as the Ludo rows, a racing
 * duplicate create resolves to one ticket, and a bot seat keeps its persona. Skipped unless
 * MATCH_TEST_DATABASE_URL is set (a throwaway database only; the CI job sets it).
 */
const url = process.env.MATCH_TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;
const suite = describe.skipIf(!url);

const ENVIRONMENT = "debug" as const;
const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

async function deadlineRows(kind: "ticket" | "match", id: string) {
  return db
    .select()
    .from(matchDeadlines)
    .where(
      and(
        eq(matchDeadlines.gameId, "ludo"),
        eq(matchDeadlines.kind, kind),
        eq(matchDeadlines.subjectId, ludoDeadlineId(ENVIRONMENT, id)),
      ),
    );
}

suite("Ludo on the match service (PostgreSQL)", () => {
  it("a subject-scoped ticket read returns only that subject's searching ticket, never their history", async () => {
    const store = new DrizzleLudoStore();
    const subject = `pg-scope-${suffix}`;
    const first = await createTicket(store, ENVIRONMENT, {
      subject,
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k1",
    });
    await cancelTicket(store, ENVIRONMENT, subject, first.ticket.ticketId);
    const second = await createTicket(store, ENVIRONMENT, {
      subject,
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k2",
    });
    const seen = await store.read(
      ENVIRONMENT,
      async (state) => state.matchmakingTickets.map((t) => t.ticketId),
      ludoTicketScope([], [subject]),
    );
    expect(seen).toEqual([second.ticket.ticketId]);
  });

  it("a private room keeps the owner's profile name and seats both players under their own names", async () => {
    const store = new DrizzleLudoStore();
    const created = await createRoom(store, ENVIRONMENT, {
      subject: `pg-room-owner-${suffix}`,
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "r1",
      profileName: "Asha",
    });
    const [stored] = await db
      .select()
      .from(ludoRooms)
      .where(eq(ludoRooms.roomCode, created.room.roomCode));
    expect(stored.ownerProfileName).toBe("Asha");
    const joined = await joinRoom(store, ENVIRONMENT, {
      subject: `pg-room-guest-${suffix}`,
      roomCode: created.room.roomCode,
      idempotencyKey: "r2",
      profileName: "Ravi",
    });
    const players = await db
      .select()
      .from(ludoPlayers)
      .where(eq(ludoPlayers.matchId, joined.matchState.matchId));
    const bySeat = players.sort((a, b) => a.seat - b.seat).map((p) => p.persona);
    expect(bySeat.map((persona) => (persona as { name: string }).name)).toEqual(["Asha", "Ravi"]);
  });

  it("writes the ticket deadline and telemetry with the ticket, and clears them on cancel", async () => {
    const store = new DrizzleLudoStore();
    const subject = `pg-cancel-${suffix}`;
    const { ticket } = await createTicket(store, ENVIRONMENT, {
      subject,
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k1",
    });
    expect(await deadlineRows("ticket", ticket.ticketId)).toHaveLength(1);
    const created = await db
      .select()
      .from(matchTelemetry)
      .where(and(eq(matchTelemetry.gameId, "ludo"), eq(matchTelemetry.ticketId, ticket.ticketId)));
    expect(created.map((row) => row.event)).toContain("ticket_created");

    await cancelTicket(store, ENVIRONMENT, subject, ticket.ticketId);
    expect(await deadlineRows("ticket", ticket.ticketId)).toHaveLength(0);
  });

  it("two racing creates of the same search leave one searching ticket", async () => {
    const store = new DrizzleLudoStore();
    const subject = `pg-race-${suffix}`;
    const input = { subject, mode: "classic" as const, seatTarget: 2 };
    const [a, b] = await Promise.all([
      createTicket(store, ENVIRONMENT, { ...input, idempotencyKey: "ka" }),
      createTicket(store, ENVIRONMENT, { ...input, idempotencyKey: "kb" }),
    ]);
    expect(a.ticket.ticketId).toBe(b.ticket.ticketId);
    const rows = await db
      .select()
      .from(ludoMatchmakingTickets)
      .where(
        and(
          eq(ludoMatchmakingTickets.subject, subject),
          eq(ludoMatchmakingTickets.status, "searching"),
        ),
      );
    expect(rows).toHaveLength(1);
  });

  it("a bot-filled match stores the persona and gets a match deadline", async () => {
    const store = new DrizzleLudoStore();
    // Keep other tests' tickets out of the FIFO group this sweep fills.
    await db
      .delete(ludoMatchmakingTickets)
      .where(
        and(
          eq(ludoMatchmakingTickets.environment, ENVIRONMENT),
          eq(ludoMatchmakingTickets.status, "searching"),
        ),
      );
    const subject = `pg-fill-${suffix}`;
    const { ticket } = await createTicket(store, ENVIRONMENT, {
      subject,
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k1",
    });
    await db
      .update(ludoMatchmakingTickets)
      .set({ createdAt: new Date(Date.now() - 60_000) })
      .where(eq(ludoMatchmakingTickets.ticketId, ticket.ticketId));
    const adapter = createLudoMatchAdapter({ store, dependencies: {} });
    await adapter.advance(
      { gameId: "ludo", kind: "ticket", id: ludoDeadlineId(ENVIRONMENT, ticket.ticketId) },
      new Date().toISOString(),
    );
    const [matched] = await db
      .select()
      .from(ludoMatchmakingTickets)
      .where(eq(ludoMatchmakingTickets.ticketId, ticket.ticketId));
    expect(matched.status).toBe("matched");
    const matchId = matched.matchedMatchId as string;
    const players = await db.select().from(ludoPlayers).where(eq(ludoPlayers.matchId, matchId));
    const bot = players.find((p) => p.isBot);
    expect(bot?.persona).toMatchObject({ name: expect.any(String), avatarId: expect.any(String) });
    expect(await deadlineRows("ticket", ticket.ticketId)).toHaveLength(0);
    expect(await deadlineRows("match", matchId)).toHaveLength(1);
  });
});
