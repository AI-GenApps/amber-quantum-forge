import { describe, expect, it } from "vitest";
import { createKeyedWindowLimiter } from "../match/rate-limit";
import { BOT_AFTER_20S, harness, NO_BOTS } from "./test-helpers";

/// Per-player caps, the create rate limit and idempotent creates (epic 33, milestone 4).

const CONTROL = { baseSeconds: 180, incrementSeconds: 2 };
const room = { ...CONTROL, rated: false, hostColor: "random" as const };
const KEY = "retry-key-0001";

describe("active match cap", () => {
  it("refuses a second quick match while one is running, naming the running one", async () => {
    const h = harness({ botFillPolicy: NO_BOTS });
    await h.service.createTicket("alice", { ...CONTROL, rated: true });
    const paired = await h.service.createTicket("bob", { ...CONTROL, rated: true });
    await expect(h.service.createTicket("bob", { ...CONTROL, rated: true })).rejects.toMatchObject({
      status: 409,
      code: "chess_active_match_limit",
      extra: { matchId: paired.matchId },
    });
    // The other side of the match is limited too.
    await expect(
      h.service.createTicket("alice", { ...CONTROL, rated: false }),
    ).rejects.toMatchObject({ code: "chess_active_match_limit" });
  });

  it("allows another quick match once the first ended", async () => {
    const h = harness({ botFillPolicy: NO_BOTS });
    await h.service.createTicket("alice", { ...CONTROL, rated: true });
    const paired = await h.service.createTicket("bob", { ...CONTROL, rated: true });
    await h.service.resign("bob", paired.matchId as string);
    const next = await h.service.createTicket("bob", { ...CONTROL, rated: true });
    expect(next.status).toBe("waiting");
  });

  it("does not count a room match, and the limit is configurable", async () => {
    const h = harness({ botFillPolicy: NO_BOTS, limits: { activeQuickMatches: 2, openRooms: 3 } });
    await h.startMatch("alice", "bob");
    await h.service.createTicket("alice", { ...CONTROL, rated: true });
    const paired = await h.service.createTicket("bob", { ...CONTROL, rated: true });
    expect(paired.status).toBe("matched");
    // Second slot is free for alice and bob (one quick match each so far).
    expect((await h.service.createTicket("alice", { ...CONTROL, rated: false })).status).toBe(
      "waiting",
    );
  });

  it("counts only live matches: one whose first-move window ran out frees the slot", async () => {
    const h = harness({ botFillPolicy: NO_BOTS });
    await h.service.createTicket("alice", { ...CONTROL, rated: true });
    await h.service.createTicket("bob", { ...CONTROL, rated: true });
    // Nobody moved and nobody read the match, so no sweep or read has ended it yet.
    h.clock.now += 61_000;
    expect((await h.service.createTicket("alice", { ...CONTROL, rated: true })).status).toBe(
      "waiting",
    );
  });

  it("a waiting ticket is replaced by a new search, not refused", async () => {
    const h = harness({ botFillPolicy: NO_BOTS });
    const first = await h.service.createTicket("alice", { ...CONTROL, rated: true });
    const second = await h.service.createTicket("alice", { ...CONTROL, rated: true });
    expect(second.id).not.toBe(first.id);
    expect((await h.service.getTicket("alice", first.id)).status).toBe("cancelled");
  });
});

describe("open room cap", () => {
  it("refuses a fourth open room and allows one again after a cancel", async () => {
    const h = harness();
    const codes: string[] = [];
    for (let n = 0; n < 3; n++) codes.push((await h.service.createRoom("alice", room)).code);
    await expect(h.service.createRoom("alice", room)).rejects.toMatchObject({
      status: 409,
      code: "chess_room_limit",
    });
    await h.service.cancelRoom("alice", codes[0] as string);
    expect((await h.service.createRoom("alice", room)).status).toBe("open");
  });

  it("does not count expired rooms or other hosts' rooms", async () => {
    const h = harness();
    for (let n = 0; n < 3; n++) await h.service.createRoom("alice", room);
    expect((await h.service.createRoom("bob", room)).status).toBe("open");
    h.clock.now += 16 * 60_000;
    expect((await h.service.createRoom("alice", room)).status).toBe("open");
  });

  it("a joined room frees its slot", async () => {
    const h = harness();
    const rooms = [];
    for (let n = 0; n < 3; n++) rooms.push(await h.service.createRoom("alice", room));
    await h.service.joinRoom("bob", (rooms[0] as { code: string }).code);
    expect((await h.service.createRoom("alice", room)).status).toBe("open");
  });
});

describe("create rate limit", () => {
  it("allows ten tickets a minute per player, then 429 with a retry hint", async () => {
    const h = harness({ botFillPolicy: NO_BOTS });
    for (let n = 0; n < 10; n++) await h.service.createTicket("alice", { ...CONTROL, rated: true });
    const error = await h.service
      .createTicket("alice", { ...CONTROL, rated: true })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 429, code: "chess_rate_limited" });
    expect((error as { extra: { retryAfterSeconds: number } }).extra.retryAfterSeconds).toBe(60);
    // Another player is unaffected, and so are rooms of the same player.
    expect((await h.service.createTicket("bob", { ...CONTROL, rated: false })).status).toBe(
      "waiting",
    );
    expect((await h.service.createRoom("alice", room)).status).toBe("open");
    h.clock.now += 60_000;
    expect((await h.service.createTicket("alice", { ...CONTROL, rated: true })).status).toBe(
      "waiting",
    );
  });

  it("limits rooms the same way", async () => {
    const h = harness({
      limits: { activeQuickMatches: 1, openRooms: 100 },
      createLimiter: createKeyedWindowLimiter(2, 60_000),
    });
    await h.service.createRoom("alice", room);
    await h.service.createRoom("alice", room);
    await expect(h.service.createRoom("alice", room)).rejects.toMatchObject({
      code: "chess_rate_limited",
    });
  });
});

describe("a replay while the rate budget is spent", () => {
  it("returns the first ticket instead of 429", async () => {
    const h = harness({
      botFillPolicy: NO_BOTS,
      createLimiter: createKeyedWindowLimiter(2, 60_000),
    });
    const input = { ...CONTROL, rated: true, idempotencyKey: KEY };
    const first = await h.service.createTicket("alice", input);
    await h.service.createTicket("alice", { ...CONTROL, rated: true });
    await expect(
      h.service.createTicket("alice", { ...CONTROL, rated: true }),
    ).rejects.toMatchObject({ code: "chess_rate_limited" });
    expect((await h.service.createTicket("alice", input)).id).toBe(first.id);
  });

  it("returns the first room instead of 429", async () => {
    const h = harness({
      limits: { activeQuickMatches: 1, openRooms: 100 },
      createLimiter: createKeyedWindowLimiter(2, 60_000),
    });
    const input = { ...room, idempotencyKey: KEY };
    const first = await h.service.createRoom("alice", input);
    await h.service.createRoom("alice", room);
    await expect(h.service.createRoom("alice", room)).rejects.toMatchObject({
      code: "chess_rate_limited",
    });
    expect((await h.service.createRoom("alice", input)).code).toBe(first.code);
  });

  it("does not pair or bot-fill a replayed ticket that has outlived its TTL", async () => {
    const h = harness({ botFillPolicy: BOT_AFTER_20S });
    const input = { ...CONTROL, rated: false, idempotencyKey: KEY };
    const first = await h.service.createTicket("alice", input);
    h.clock.now += 130_000;
    const replay = await h.service.createTicket("alice", input);
    expect(replay).toMatchObject({ id: first.id, status: "expired", matchId: null });
  });
});

describe("keyed window limiter", () => {
  it("counts per key and resets after the window", () => {
    const limiter = createKeyedWindowLimiter(2, 1_000);
    expect(limiter.take("a", 0)).toBe(true);
    expect(limiter.take("a", 10)).toBe(true);
    expect(limiter.take("a", 20)).toBe(false);
    expect(limiter.take("b", 20)).toBe(true);
    expect(limiter.retryAfterSeconds("a", 20)).toBe(1);
    expect(limiter.take("a", 1_000)).toBe(true);
  });

  it("keeps at most maxKeys windows", () => {
    const limiter = createKeyedWindowLimiter(1, 60_000, 3);
    for (const key of ["a", "b", "c", "d", "e"]) expect(limiter.take(key, 0)).toBe(true);
    // The oldest windows were dropped, so their keys start fresh.
    expect(limiter.take("a", 1)).toBe(true);
    // A key that is still tracked stays limited.
    expect(limiter.take("e", 1)).toBe(false);
  });
});

describe("idempotent creates", () => {
  it("returns the same ticket for a repeated key without making another", async () => {
    const h = harness({ botFillPolicy: NO_BOTS });
    const input = { ...CONTROL, rated: true, idempotencyKey: KEY };
    const first = await h.service.createTicket("alice", input);
    const second = await h.service.createTicket("alice", input);
    expect(second.id).toBe(first.id);
    expect(h.telemetry.named("ticket_created")).toHaveLength(1);
    // Concurrent retries converge too.
    const [a, b] = await Promise.all([
      h.service.createTicket("alice", input),
      h.service.createTicket("alice", input),
    ]);
    expect([a.id, b.id]).toEqual([first.id, first.id]);
  });

  it("still returns the ticket after it matched (the retry must not start a new search)", async () => {
    const h = harness({ botFillPolicy: NO_BOTS });
    const input = { ...CONTROL, rated: true, idempotencyKey: KEY };
    const first = await h.service.createTicket("alice", input);
    const paired = await h.service.createTicket("bob", { ...CONTROL, rated: true });
    const again = await h.service.createTicket("alice", input);
    expect(again).toMatchObject({ id: first.id, status: "matched", matchId: paired.matchId });
  });

  it("a different key makes a new ticket, and keys do not collide across players", async () => {
    const h = harness({ botFillPolicy: NO_BOTS });
    const a = await h.service.createTicket("alice", {
      ...CONTROL,
      rated: false,
      idempotencyKey: KEY,
    });
    const b = await h.service.createTicket("bob", {
      baseSeconds: 60,
      incrementSeconds: 0,
      rated: false,
      idempotencyKey: KEY,
    });
    const c = await h.service.createTicket("alice", {
      ...CONTROL,
      rated: false,
      idempotencyKey: "retry-key-0002",
    });
    expect(new Set([a.id, b.id, c.id]).size).toBe(3);
  });

  it("returns the same room for a repeated key", async () => {
    const h = harness();
    const input = { ...room, idempotencyKey: KEY };
    const first = await h.service.createRoom("alice", input);
    const second = await h.service.createRoom("alice", input);
    expect(second.code).toBe(first.code);
    const other = await h.service.createRoom("alice", {
      ...room,
      idempotencyKey: "retry-key-0002",
    });
    expect(other.code).not.toBe(first.code);
  });

  it("a replay is not stopped by the caps (it creates nothing)", async () => {
    const h = harness();
    const input = { ...room, idempotencyKey: KEY };
    const first = await h.service.createRoom("alice", input);
    await h.service.createRoom("alice", room);
    await h.service.createRoom("alice", room);
    expect((await h.service.createRoom("alice", input)).code).toBe(first.code);
  });
});
