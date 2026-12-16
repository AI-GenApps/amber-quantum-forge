import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { signAccessToken } from "../../lib/jwt";
import { AdvanceRegistry } from "../match/advance-registry";
import { type ChessMatchRecord, UNTIMED_INACTIVITY_MS } from "./contracts";
import {
  CHESS_GAME_ID,
  chessBotFillDue,
  chessBotFillPolicy,
  chessBotFillReadyAtMs,
  chessMatchDeadline,
  chessRoomDeadline,
  chessTicketDeadline,
  inactivityDeadlineMs,
} from "./deadlines";
import { createChessMatchAdapter } from "./match-adapter";
import { registerConfiguredChessMatchAdapter } from "./match-registration";
import { createChessRoutes } from "./routes";
import { BOT_AFTER_20S, harness, NO_BOTS, T0 } from "./test-helpers";

/// The match service seams of chess (epic 33): deadline rows, the advance adapter, the 72 h
/// inactivity rule for untimed games and the request-level contracts of the new limits.

const ticket = (overrides: Partial<Parameters<typeof chessTicketDeadline>[0]> = {}) => ({
  id: "t1",
  uid: "alice",
  baseSeconds: 300,
  incrementSeconds: 0,
  rated: false,
  rating: 1200,
  status: "waiting" as const,
  matchId: null,
  idempotencyKey: null,
  createdAt: new Date(T0),
  updatedAt: new Date(T0),
  ...overrides,
});

describe("bot-fill policy", () => {
  it("jitters the wait between 20 and 35 s per ticket, deterministically", () => {
    const policy = chessBotFillPolicy({});
    const waits = Array.from({ length: 40 }, (_, n) => {
      const ready = chessBotFillReadyAtMs(ticket({ id: `ticket-${n}` }), policy) as number;
      return ready - T0;
    });
    expect(Math.min(...waits)).toBeGreaterThanOrEqual(20_000);
    expect(Math.max(...waits)).toBeLessThanOrEqual(35_000);
    expect(new Set(waits).size).toBeGreaterThan(10);
    expect(chessBotFillReadyAtMs(ticket({ id: "ticket-3" }), policy)).toBe(
      T0 + (waits[3] as number),
    );
  });

  it("is never due for a rated ticket", () => {
    const policy = chessBotFillPolicy({});
    expect(chessBotFillReadyAtMs(ticket({ rated: true }), policy)).toBeNull();
    expect(chessBotFillDue(ticket({ rated: true }), policy, T0 + 10 * 60_000)).toBe(false);
    expect(chessBotFillDue(ticket(), policy, T0 + 10 * 60_000)).toBe(true);
    expect(chessBotFillDue(ticket(), policy, T0)).toBe(false);
  });

  it("honours the env overrides", () => {
    expect(chessBotFillPolicy({ CHESS_BOT_FILL_DISABLED: "1" }).enabled).toBe(false);
    expect(chessBotFillPolicy({ CHESS_MATCHMAKING_BOT_FILL_SECONDS: "5" })).toEqual({
      enabled: true,
      minWaitMs: 5_000,
      maxWaitMs: 5_000,
    });
  });
});

describe("deadline rows", () => {
  it("a ticket falls due at the earliest of retry, bot fill and expiry", () => {
    const policy = BOT_AFTER_20S;
    const due = (t: ReturnType<typeof ticket>, nowMs: number) =>
      Date.parse(chessTicketDeadline(t, nowMs, policy)?.dueAt as string) - T0;
    expect(due(ticket(), T0)).toBe(10_000);
    expect(due(ticket(), T0 + 15_000)).toBe(20_000);
    expect(due(ticket(), T0 + 60_000)).toBe(20_000);
    // A rated ticket has no bot-fill moment: retry, then expiry.
    expect(due(ticket({ rated: true }), T0 + 115_000)).toBe(120_000);
    expect(chessTicketDeadline(ticket({ status: "matched" }), T0, policy)).toBeNull();
  });

  it("an open room falls due at its expiry, any other room never", () => {
    const room = {
      code: "ABCDEF",
      hostUid: "alice",
      guestUid: null,
      baseSeconds: 300,
      incrementSeconds: 0,
      rated: false,
      hostColor: "random" as const,
      status: "open" as const,
      matchId: null,
      expiresAt: new Date(T0 + 900_000),
      idempotencyKey: null,
      createdAt: new Date(T0),
    };
    expect(chessRoomDeadline(room)).toMatchObject({
      kind: "room",
      id: "ABCDEF",
      dueAt: new Date(T0 + 900_000).toISOString(),
    });
    expect(chessRoomDeadline({ ...room, status: "matched" })).toBeNull();
  });

  it("writes and clears the rows of rooms and timed matches in the request's transaction", async () => {
    const h = harness({ botFillPolicy: NO_BOTS });
    const room = await h.service.createRoom("alice", {
      baseSeconds: 60,
      incrementSeconds: 0,
      rated: false,
      hostColor: "white",
    });
    expect(h.scheduler.all()).toMatchObject([{ kind: "room", id: room.code }]);
    const { match } = await h.service.joinRoom("bob", room.code);
    // The room's row is gone; the match's row is the first-move window.
    const rows = h.scheduler.all();
    expect(rows).toMatchObject([{ kind: "match", id: match.id, version: 1 }]);
    expect(Date.parse(rows[0]?.dueAt as string)).toBe(T0 + 60_000);
    const moved = await h.play(match, "e2e4");
    expect(h.scheduler.all()[0]?.version).toBe(moved.seq);
    await h.service.resign("alice", match.id);
    expect(h.scheduler.all()).toEqual([]);
  });

  it("a failed request leaves no deadline change behind", async () => {
    const h = harness({ botFillPolicy: NO_BOTS });
    const start = await h.startMatch("alice", "bob");
    await expect(
      h.service.submitMove("alice", start.id, {
        clientMoveId: "move-aaaaaaaa",
        uci: "e2e5",
        expectedSeq: start.seq,
        thinkMs: undefined,
      }),
    ).rejects.toMatchObject({ code: "chess_illegal_move" });
    expect(h.scheduler.all()).toMatchObject([{ kind: "match", id: start.id, version: start.seq }]);
  });
});

describe("untimed games and the 72 h inactivity rule", () => {
  const UNTIMED = { baseSeconds: 0, incrementSeconds: 0 };

  async function untimed(rated: boolean, plies: string[]) {
    const h = harness();
    const start = await h.startMatch("alice", "bob", UNTIMED, rated);
    const match = await h.playAll(start, plies);
    return { h, match };
  }

  const TEN_PLIES = [
    "e2e4",
    "e7e5",
    "g1f3",
    "b8c6",
    "f1c4",
    "g8f6",
    "d2d3",
    "f8c5",
    "c2c3",
    "d7d6",
  ];

  it("ends as abandoned in favour of the player not on move, and stays rated after ten plies", async () => {
    const { h, match } = await untimed(true, TEN_PLIES);
    expect(match.turn).toBe("white"); // alice (white) is on move, so bob wins
    h.clock.now += UNTIMED_INACTIVITY_MS;
    const done = await h.service.getMatch("bob", match.id);
    expect(done).toMatchObject({ status: "finished", result: "0-1", reason: "abandoned" });
    expect(done.ratingChange).not.toBeNull();
    expect((await h.service.getProfile("bob")).rating).toBeGreaterThan(1200);
    expect(h.telemetry.named("match_ended").pop()).toMatchObject({ reason: "abandoned" });
  });

  it("is unrated when fewer than ten plies were played", async () => {
    const { h, match } = await untimed(true, ["e2e4", "e7e5", "g1f3"]);
    h.clock.now += UNTIMED_INACTIVITY_MS;
    const done = await h.service.getMatch("alice", match.id);
    // Black is on move, so white (alice) wins; nobody's rating moves.
    expect(done).toMatchObject({ status: "finished", result: "1-0", reason: "abandoned" });
    expect(done.ratingChange).toBeNull();
    expect(await h.service.getProfile("alice")).toMatchObject({ rating: 1200, games: 0 });
  });

  it("does nothing a second before the limit and shows no deadline to clients", async () => {
    const { h, match } = await untimed(false, ["e2e4", "e7e5"]);
    expect(match.clock.deadlineAt).toBeNull();
    expect(match.clock.running).toBe(false);
    h.clock.now += UNTIMED_INACTIVITY_MS - 1;
    expect((await h.service.getMatch("alice", match.id)).status).toBe("active");
  });

  it("counts from the last move, not from the start", async () => {
    const { h, match } = await untimed(false, ["e2e4", "e7e5"]);
    h.clock.now += UNTIMED_INACTIVITY_MS - 60_000;
    const moved = await h.play(match, "g1f3");
    h.clock.now += UNTIMED_INACTIVITY_MS - 1;
    expect((await h.service.getMatch("alice", moved.id)).status).toBe("active");
  });

  it("has a deadline row at the inactivity limit, and the cron sweep ends the game", async () => {
    const { h, match } = await untimed(false, ["e2e4", "e7e5"]);
    const row = h.scheduler.all()[0];
    expect(row).toMatchObject({ kind: "match", id: match.id });
    expect(Date.parse(row?.dueAt as string) - h.clock.now).toBe(UNTIMED_INACTIVITY_MS);
    h.clock.now += UNTIMED_INACTIVITY_MS;
    expect(await h.service.sweep()).toMatchObject({ timedOut: 1 });
    expect((await h.service.getMatch("bob", match.id)).reason).toBe("abandoned");
    expect(h.scheduler.all()).toEqual([]);
  });

  it("never applies to a timed game, whose clock decides", async () => {
    const h = harness();
    const start = await h.startMatch("alice", "bob", { baseSeconds: 300, incrementSeconds: 0 });
    const match = await h.playAll(start, ["e2e4", "e7e5"]);
    h.clock.now += 100_000;
    expect((await h.service.getMatch("alice", match.id)).status).toBe("active");
    h.clock.now += 300_000;
    expect((await h.service.getMatch("alice", match.id)).reason).toBe("timeout");
  });

  it("derives the inactivity deadline only for an untimed game past the first move window", async () => {
    const { h, match } = await untimed(false, ["e2e4"]);
    const snapshot = h.snapshot();
    const record = snapshot.matches.get(match.id) as ChessMatchRecord;
    expect(inactivityDeadlineMs(record)).toBeNull();
    expect(inactivityDeadlineMs({ ...record, movesUci: "e2e4 e7e5" })).toBe(
      record.turnStartedAt.getTime() + UNTIMED_INACTIVITY_MS,
    );
    expect(chessMatchDeadline({ ...record, status: "finished" })).toBeNull();
  });
});

describe("match adapter", () => {
  it("advances a due bot fill, then a due room, and reports the next deadline", async () => {
    const h = harness({ botFillPolicy: BOT_AFTER_20S });
    const adapter = createChessMatchAdapter(h.service);
    const waiting = await h.service.createTicket("alice", {
      baseSeconds: 300,
      incrementSeconds: 0,
      rated: false,
    });
    const key = { gameId: CHESS_GAME_ID, kind: "ticket" as const, id: waiting.id };
    // Early: nothing due, the next deadline is the retry.
    const early = await adapter.advance(key, new Date(h.clock.now).toISOString());
    expect(early.next).toMatchObject({ kind: "ticket", id: waiting.id });
    expect((await h.service.getTicket("alice", waiting.id)).status).toBe("waiting");
    h.clock.now += 20_000;
    const filled = await adapter.advance(key, new Date(h.clock.now).toISOString());
    expect(filled.next).toBeNull();
    const after = await h.service.getTicket("alice", waiting.id);
    expect(after.status).toBe("matched");
    // Repeating is harmless.
    expect((await adapter.advance(key, new Date(h.clock.now).toISOString())).next).toBeNull();

    const room = await h.service.createRoom("bob", {
      baseSeconds: 300,
      incrementSeconds: 0,
      rated: false,
      hostColor: "random",
    });
    h.clock.now += 16 * 60_000;
    const roomKey = { gameId: CHESS_GAME_ID, kind: "room" as const, id: room.code };
    expect((await adapter.advance(roomKey, new Date(h.clock.now).toISOString())).next).toBeNull();
    expect((await h.service.getRoom(room.code)).status).toBe("expired");
  });

  it("expires a ticket and advances an unknown subject to nothing", async () => {
    const h = harness({ botFillPolicy: NO_BOTS });
    const adapter = createChessMatchAdapter(h.service);
    const waiting = await h.service.createTicket("alice", {
      baseSeconds: 300,
      incrementSeconds: 0,
      rated: true,
    });
    h.clock.now += 121_000;
    const key = { gameId: CHESS_GAME_ID, kind: "ticket" as const, id: waiting.id };
    expect((await adapter.advance(key, new Date(h.clock.now).toISOString())).next).toBeNull();
    expect((await h.service.getTicket("alice", waiting.id)).status).toBe("expired");
    expect(h.telemetry.named("ticket_expired")).toHaveLength(1);
    for (const kind of ["match", "ticket", "room"] as const) {
      expect(
        (await adapter.advance({ gameId: CHESS_GAME_ID, kind, id: "nope" }, "")).next,
      ).toBeNull();
    }
  });

  it("advances a flagged clock and reports a person, not a bot", async () => {
    const h = harness({ botFillPolicy: NO_BOTS });
    const adapter = createChessMatchAdapter(h.service);
    const start = await h.startMatch("alice", "bob", { baseSeconds: 30, incrementSeconds: 0 });
    const match = await h.playAll(start, ["e2e4", "e7e5"]);
    h.clock.now += 31_000;
    const outcome = await adapter.advance(
      { gameId: CHESS_GAME_ID, kind: "match", id: match.id },
      new Date(h.clock.now).toISOString(),
    );
    expect(outcome).toMatchObject({ next: null, subjectKind: "human" });
    expect((await h.service.getMatch("bob", match.id)).reason).toBe("timeout");
    expect(h.telemetry.named("turn_timeout")).toHaveLength(1);
  });

  it("authorises only the two players, with an opaque seat id", async () => {
    const h = harness();
    const adapter = createChessMatchAdapter(h.service);
    const match = await h.startMatch("alice", "bob");
    const white = await adapter.authorizeRelay?.("alice", match.id);
    const black = await adapter.authorizeRelay?.("bob", match.id);
    expect(white).toMatchObject({ seat: 0 });
    expect(black).toMatchObject({ seat: 1 });
    expect(white?.sub).toMatch(/^seat_[0-9a-f]{16}$/);
    expect(white?.sub).not.toBe(black?.sub);
    expect(await adapter.authorizeRelay?.("carol", match.id)).toBeNull();
    expect(await adapter.authorizeRelay?.("alice", "unknown")).toBeNull();
  });

  it("registers once in a registry", () => {
    const registry = new AdvanceRegistry();
    registerConfiguredChessMatchAdapter(registry);
    registerConfiguredChessMatchAdapter(registry);
    expect(registry.gameIds()).toEqual([CHESS_GAME_ID]);
  });
});

describe("HTTP contract of the new limits", () => {
  const token = (uid: string) =>
    signAccessToken({
      sub: uid,
      uid,
      email: null,
      emailVerified: false,
      provider: "anonymous",
      admin: false,
    });

  async function post(app: Hono, uid: string, path: string, body: unknown, headers = {}) {
    const res = await app.request(`/games/chess${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${await token(uid)}`,
        ...headers,
      },
      body: JSON.stringify(body),
    });
    return { status: res.status, json: (await res.json()) as Record<string, any> };
  }

  function build() {
    const h = harness({ botFillPolicy: NO_BOTS });
    const app = new Hono();
    app.route("/games/chess", createChessRoutes({ service: h.service }));
    return { h, app };
  }

  it("honours the Idempotency-Key header and the body field on tickets and rooms", async () => {
    const { app } = build();
    const body = { baseSeconds: 180, incrementSeconds: 2, rated: true };
    const header = { "Idempotency-Key": "client-key-0001" };
    const a = await post(app, "alice", "/quickmatch", body, header);
    const b = await post(app, "alice", "/quickmatch", body, header);
    expect(a.status).toBe(201);
    expect(b.json.ticket.id).toBe(a.json.ticket.id);
    const r1 = await post(app, "alice", "/rooms", { ...body, idempotencyKey: "client-key-0002" });
    const r2 = await post(app, "alice", "/rooms", { ...body, idempotencyKey: "client-key-0002" });
    expect(r2.json.room.code).toBe(r1.json.room.code);
  });

  it("rejects a malformed key", async () => {
    const { app } = build();
    const res = await post(
      app,
      "alice",
      "/rooms",
      { baseSeconds: 180, incrementSeconds: 2 },
      { "Idempotency-Key": "short" },
    );
    expect(res).toMatchObject({ status: 400 });
    expect(res.json.error.code).toBe("chess_invalid_request");
  });

  it("answers 409 for the caps and 429 for the rate limit with typed codes", async () => {
    const { app } = build();
    const room = { baseSeconds: 180, incrementSeconds: 2 };
    for (let n = 0; n < 3; n++) expect((await post(app, "alice", "/rooms", room)).status).toBe(201);
    const capped = await post(app, "alice", "/rooms", room);
    expect(capped.status).toBe(409);
    expect(capped.json.error.code).toBe("chess_room_limit");

    const ticket = { baseSeconds: 60, incrementSeconds: 0, rated: true };
    for (let n = 0; n < 10; n++)
      expect((await post(app, "bob", "/quickmatch", ticket)).status).toBe(201);
    const limited = await post(app, "bob", "/quickmatch", ticket);
    expect(limited.status).toBe(429);
    expect(limited.json.error.code).toBe("chess_rate_limited");
    expect(limited.json.retryAfterSeconds).toBeGreaterThan(0);
  });
});
