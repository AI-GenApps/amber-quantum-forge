import {
  and,
  chessMatches,
  chessPlayers,
  chessRooms,
  count,
  db,
  eq,
  inArray,
  matchDeadlines,
  matchTelemetry,
} from "@repo/db";
import { describe, expect, it } from "vitest";
import { UNTIMED_INACTIVITY_MS } from "./contracts";
import { DrizzleChessStore } from "./drizzle-store";
import { BOT_AFTER_20S, harness, seededRandom } from "./test-helpers";

/**
 * Runs chess on the match service against an isolated PostgreSQL database that already has
 * migration 0020 applied (CI applies every migration to a fresh database first): deadline rows
 * written and cleared with the change, the idempotency unique indexes, bot seats and the
 * untimed inactivity rule. Skipped unless CHESS_TEST_DATABASE_URL is set (never point it at a
 * shared or remote database).
 */
const url = process.env.CHESS_TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;
const suite = describe.skipIf(!url);

const runRandom = () => seededRandom((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) | 0);
const suffix = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
/** A time control no other test uses, so tickets of other tests never pair with these. */
const uniqueControl = () => ({
  baseSeconds: 15 + Math.floor(Math.random() * 10_000),
  incrementSeconds: 0,
});

const deadlinesOf = (subjectId: string) =>
  db
    .select()
    .from(matchDeadlines)
    .where(and(eq(matchDeadlines.gameId, "chess"), eq(matchDeadlines.subjectId, subjectId)));

const telemetryOf = (ticketId: string) =>
  db.select().from(matchTelemetry).where(eq(matchTelemetry.ticketId, ticketId));

suite("Chess on the match service (PostgreSQL)", () => {
  it("writes the ticket deadline, fills with a bot, and keeps the bot out of the player table", async () => {
    const h = harness({
      store: new DrizzleChessStore(),
      random: runRandom(),
      botFillPolicy: BOT_AFTER_20S,
      botChooser: () => ({ uci: "e7e5" }),
    });
    const uid = `bf-${suffix()}`;
    const ticket = await h.service.createTicket(uid, { ...uniqueControl(), rated: false });
    expect(await deadlinesOf(ticket.id)).toHaveLength(1);

    h.clock.now += 20_000;
    const matched = await h.service.getTicket(uid, ticket.id);
    expect(matched.status).toBe("matched");
    const matchId = matched.matchId as string;
    // The ticket's row is gone, the match has one.
    expect(await deadlinesOf(ticket.id)).toHaveLength(0);
    expect(await deadlinesOf(matchId)).toHaveLength(1);

    const [row] = await db.select().from(chessMatches).where(eq(chessMatches.id, matchId));
    expect(row).toMatchObject({ rated: false, origin: "quickmatch" });
    expect(["white", "black"]).toContain(row?.botColor);
    expect(row?.botPersona).toMatchObject({ name: expect.any(String) });
    const botUid = row?.botColor === "white" ? row.whiteUid : row?.blackUid;
    const players = await db
      .select()
      .from(chessPlayers)
      .where(inArray(chessPlayers.uid, [botUid as string]));
    expect(players).toEqual([]);

    const wire = await h.service.getMatch(uid, matchId);
    expect(JSON.stringify(wire)).not.toMatch(/"bot|is_bot|bot:/i);

    const events = (await telemetryOf(ticket.id)).map((event) => event.event);
    expect(events).toEqual(expect.arrayContaining(["ticket_created", "bot_filled", "matched"]));
    const filled = (await telemetryOf(ticket.id)).find((event) => event.event === "bot_filled");
    expect(filled?.subjectKind).toBe("bot");

    await h.service.resign(uid, matchId);
    expect(await deadlinesOf(matchId)).toHaveLength(0);
    expect(await h.service.getProfile(uid)).toMatchObject({ rating: 1200, games: 0 });
  });

  it("applies the bot's reply through advance and rolls the deadline forward", async () => {
    const h = harness({
      store: new DrizzleChessStore(),
      random: () => 0.9, // the bot takes black
      botFillPolicy: BOT_AFTER_20S,
      botChooser: () => ({ uci: "e7e5" }),
    });
    const uid = `ba-${suffix()}`;
    const ticket = await h.service.createTicket(uid, { ...uniqueControl(), rated: false });
    h.clock.now += 20_000;
    const matchId = (await h.service.getTicket(uid, ticket.id)).matchId as string;
    const start = await h.service.getMatch(uid, matchId);
    await h.play(start, "e2e4");
    h.clock.now += 30_000;
    const outcome = await h.service.advance({ gameId: "chess", kind: "match", id: matchId });
    expect(outcome.subjectKind).toBe("bot");
    expect((await h.service.getMatch(uid, matchId)).moves).toEqual(["e2e4", "e7e5"]);
    const [deadline] = await deadlinesOf(matchId);
    expect(deadline?.version).toBe(outcome.next?.version);
    await h.service.resign(uid, matchId);
  });

  it("returns one ticket and one room for concurrent creates with one idempotency key", async () => {
    const h = harness({ store: new DrizzleChessStore(), random: runRandom() });
    const uid = `id-${suffix()}`;
    const input = { ...uniqueControl(), rated: true, idempotencyKey: `key-${suffix()}-aaaa` };
    const tickets = await Promise.all([
      h.service.createTicket(uid, input),
      h.service.createTicket(uid, input),
      h.service.createTicket(uid, input),
    ]);
    expect(new Set(tickets.map((t) => t.id)).size).toBe(1);

    const roomInput = {
      ...uniqueControl(),
      rated: false,
      hostColor: "white" as const,
      idempotencyKey: `key-${suffix()}-bbbb`,
    };
    const rooms = await Promise.all([
      h.service.createRoom(uid, roomInput),
      h.service.createRoom(uid, roomInput),
    ]);
    expect(new Set(rooms.map((r) => r.code)).size).toBe(1);
    const [stored] = await db
      .select({ n: count() })
      .from(chessRooms)
      .where(eq(chessRooms.hostUid, uid));
    expect(Number(stored?.n ?? 0)).toBe(1);
  });

  it("caps open rooms and active quick matches per player", async () => {
    const h = harness({ store: new DrizzleChessStore(), random: runRandom() });
    const uid = `cap-${suffix()}`;
    const room = {
      baseSeconds: 300,
      incrementSeconds: 0,
      rated: false,
      hostColor: "random" as const,
    };
    for (let n = 0; n < 3; n++) await h.service.createRoom(uid, room);
    await expect(h.service.createRoom(uid, room)).rejects.toMatchObject({
      code: "chess_room_limit",
    });

    const control = { ...uniqueControl(), rated: true };
    const a = `qa-${suffix()}`;
    const b = `qb-${suffix()}`;
    await h.service.createTicket(a, control);
    const paired = await h.service.createTicket(b, control);
    expect(paired.status).toBe("matched");
    await expect(h.service.createTicket(b, control)).rejects.toMatchObject({
      code: "chess_active_match_limit",
    });
  });

  it("ends an untimed game after 72 h without a move: abandoned, unrated below ten plies", async () => {
    const h = harness({ store: new DrizzleChessStore(), random: runRandom() });
    const id = suffix();
    const [white, black] = [`uw-${id}`, `ub-${id}`];
    const start = await h.startMatch(white, black, { baseSeconds: 0, incrementSeconds: 0 }, true);
    const played = await h.playAll(start, ["e2e4", "e7e5"]);
    // Backdate the turn instead of faking a clock three days ahead of a shared database.
    await db
      .update(chessMatches)
      .set({ turnStartedAt: new Date(h.clock.now - UNTIMED_INACTIVITY_MS) })
      .where(eq(chessMatches.id, played.id));
    const swept = await h.service.sweep();
    expect(swept.timedOut).toBeGreaterThanOrEqual(1);
    const done = await h.service.getMatch(white, played.id);
    expect(done).toMatchObject({ status: "finished", result: "0-1", reason: "abandoned" });
    expect(done.ratingChange).toBeNull();
    expect(await h.service.getProfile(white)).toMatchObject({ rating: 1200, games: 0 });
    expect(await deadlinesOf(played.id)).toHaveLength(0);
  });
});
