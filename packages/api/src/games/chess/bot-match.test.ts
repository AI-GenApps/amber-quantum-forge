import { describe, expect, it } from "vitest";
import type { BotChooser } from "./bot-play";
import type { ChessMatchWire } from "./contracts";
import { chessMatchDeadline } from "./deadlines";
import { newCtx, startMatch } from "./match-ops";
import { BOT_AFTER_20S, harness, NO_BOTS, T0 } from "./test-helpers";
import { isValidUsername } from "./username";

/// Bot fill, the bot's play and what a client may learn about it (epic 33 bot policy).

const CONTROL = { baseSeconds: 300, incrementSeconds: 0 };
const UNRATED = { ...CONTROL, rated: false };
const RATED = { ...CONTROL, rated: true };

/** A bot that plays a fixed move per ply (index = plies already played). */
const scripted =
  (byPly: Record<number, string>): BotChooser =>
  (request) => ({ uci: byPly[request.movesUci.length] as string });

/** Constant randomness 0.9: the bot takes black (`random() < 0.5` is white). */
const BOT_IS_BLACK = () => 0.9;

/** Fool's mate: white blunders, the (black) bot mates. */
const FOOLS_MATE = scripted({ 1: "e7e5", 3: "d8h4" });

/** Everything a client could see of the bot, as text: field names and values. */
const leakage = (value: unknown): string[] => {
  const found: string[] = [];
  const walk = (node: unknown, path: string): void => {
    if (typeof node === "string" && /^bot:/i.test(node)) found.push(`${path}=${node}`);
    if (node && typeof node === "object") {
      for (const [key, child] of Object.entries(node)) {
        if (/bot/i.test(key)) found.push(`${path}.${key}`);
        walk(child, `${path}.${key}`);
      }
    }
  };
  walk(value, "$");
  return found;
};

async function botMatch(h: ReturnType<typeof harness>, uid = "alice"): Promise<ChessMatchWire> {
  const ticket = await h.service.createTicket(uid, UNRATED);
  h.clock.now += 20_000;
  const matched = await h.service.getTicket(uid, ticket.id);
  expect(matched.status).toBe("matched");
  return h.service.getMatch(uid, matched.matchId as string);
}

describe("bot fill", () => {
  it("fills an unrated quick-match ticket only after its wait", async () => {
    const h = harness({ botFillPolicy: BOT_AFTER_20S, random: BOT_IS_BLACK });
    const ticket = await h.service.createTicket("alice", UNRATED);
    h.clock.now += 19_999;
    expect((await h.service.getTicket("alice", ticket.id)).status).toBe("waiting");
    h.clock.now += 1;
    const filled = await h.service.getTicket("alice", ticket.id);
    expect(filled.status).toBe("matched");
    const match = await h.service.getMatch("alice", filled.matchId as string);
    expect(match).toMatchObject({ rated: false, origin: "quickmatch", yourColor: "white" });
  });

  it("never fills a rated ticket, however long it waits", async () => {
    const h = harness({ botFillPolicy: BOT_AFTER_20S });
    const ticket = await h.service.createTicket("alice", RATED);
    h.clock.now += 100_000;
    expect((await h.service.getTicket("alice", ticket.id)).status).toBe("waiting");
    expect(h.telemetry.named("bot_filled")).toHaveLength(0);
  });

  it("never puts a bot in a room", async () => {
    const h = harness({ botFillPolicy: BOT_AFTER_20S });
    const room = await h.service.createRoom("alice", {
      ...CONTROL,
      rated: false,
      hostColor: "white",
    });
    h.clock.now += 60_000;
    expect((await h.service.getRoom(room.code)).status).toBe("open");
    await h.service.sweep();
    expect((await h.service.getRoom(room.code)).status).toBe("open");
    expect(h.telemetry.named("bot_filled")).toHaveLength(0);
  });

  it("pairs two people before any bot is seated", async () => {
    const h = harness({ botFillPolicy: BOT_AFTER_20S });
    await h.service.createTicket("alice", UNRATED);
    const bob = await h.service.createTicket("bob", UNRATED);
    expect(bob.status).toBe("matched");
    expect(h.telemetry.named("bot_filled")).toHaveLength(0);
  });

  it("does nothing when the bot policy is off", async () => {
    const h = harness({ botFillPolicy: NO_BOTS });
    const ticket = await h.service.createTicket("alice", UNRATED);
    h.clock.now += 60_000;
    expect((await h.service.getTicket("alice", ticket.id)).status).toBe("waiting");
  });

  it("the cron sweep fills a due ticket nobody polls", async () => {
    const h = harness({ botFillPolicy: BOT_AFTER_20S });
    const ticket = await h.service.createTicket("alice", UNRATED);
    h.clock.now += 25_000;
    expect(await h.service.sweep()).toMatchObject({ botFilled: 1, paired: 0 });
    expect((await h.service.getTicket("alice", ticket.id)).status).toBe("matched");
  });
});

describe("what a client sees of the bot", () => {
  it("shows a persona with a display rating near the player, and no bot marker", async () => {
    const h = harness({ botFillPolicy: BOT_AFTER_20S, random: BOT_IS_BLACK });
    const match = await botMatch(h);
    expect(leakage(match)).toEqual([]);
    expect(match.black.nickname.length).toBeGreaterThan(0);
    expect(match.black.uid).not.toMatch(/^bot:/);
    // The seat uid has the shape of a Firebase uid (28 base62 characters), not a hex digest.
    expect(match.black.uid).toMatch(/^[A-Za-z0-9]{28}$/);
    expect(match.black.uid).not.toMatch(/^[0-9a-f]{28}$/);
    expect(Math.abs(match.black.rating - match.white.rating)).toBeLessThanOrEqual(60);
    // The player is shown as themselves.
    expect(match.white.uid).toBe("alice");
    const events = await h.service.getEvents("alice", match.id, 0);
    expect(leakage(events)).toEqual([]);
    expect(h.published.flatMap((event) => leakage(event))).toEqual([]);
    expect((await h.service.listActive("alice")).flatMap((m) => leakage(m))).toEqual([]);
  });

  it("gives the same persona on every read and a different one per match", async () => {
    const h = harness({ botFillPolicy: BOT_AFTER_20S, random: BOT_IS_BLACK });
    const first = await botMatch(h, "alice");
    const again = await h.service.getMatch("alice", first.id);
    expect(again.black).toEqual(first.black);
    const names = new Set<string>();
    for (let n = 0; n < 8; n++) names.add((await botMatch(h, `player${n}`)).black.nickname);
    expect(names.size).toBeGreaterThan(1);
  });

  it("only gives names a person could have chosen", async () => {
    const h = harness({ botFillPolicy: BOT_AFTER_20S, random: BOT_IS_BLACK });
    for (let n = 0; n < 60; n++) {
      const { black } = await botMatch(h, `player${n}`);
      expect(isValidUsername(black.nickname, "other"), black.nickname).toBe(true);
    }
  });

  it("never gives the bot the name of a live player", async () => {
    const h = harness({ botFillPolicy: BOT_AFTER_20S, random: BOT_IS_BLACK });
    // A live player takes a bot's name; later bots keep clear of every live name.
    const first = await botMatch(h, "player0");
    const taken = first.black.nickname;
    await h.service.getProfile("carol");
    await h.service.setNickname("carol", { nickname: taken });
    const players = Array.from(h.snapshot().players.values()).map((p) => p.nickname.toLowerCase());
    expect(players).toContain(taken.toLowerCase());
    for (let n = 1; n < 40; n++) {
      const { black } = await botMatch(h, `player${n}`);
      expect(players).not.toContain(black.nickname.toLowerCase());
    }
  });

  it("matches the ticket the player polled: the same match id in the ticket and the match", async () => {
    const h = harness({ botFillPolicy: BOT_AFTER_20S });
    const match = await botMatch(h);
    expect((await h.service.listActive("alice")).map((m) => m.id)).toEqual([match.id]);
  });
});

describe("the bot plays", () => {
  it("replies once its think time has passed, on the next read", async () => {
    const h = harness({
      botFillPolicy: BOT_AFTER_20S,
      random: BOT_IS_BLACK,
      botChooser: scripted({ 1: "e7e5" }),
    });
    const start = await botMatch(h);
    const afterHuman = await h.play(start, "e2e4");
    expect(afterHuman.moves).toEqual(["e2e4"]);
    // Within 0.8 s (the think floor) the bot has not answered.
    h.clock.now += 700;
    expect((await h.service.getMatch("alice", start.id)).moves).toHaveLength(1);
    h.clock.now += 30_000;
    const later = await h.service.getMatch("alice", start.id);
    expect(later.moves).toEqual(["e2e4", "e7e5"]);
    expect(later.turn).toBe("white");
    // The human's turn starts when the reply is applied, not when it was due: the delay in
    // noticing it is never charged to them.
    expect(Date.parse(later.clock.turnStartedAt)).toBe(h.clock.now);
    expect(later.clock.whiteMs).toBe(300_000);
  });

  it("opens as white without being asked", async () => {
    const h = harness({
      botFillPolicy: BOT_AFTER_20S,
      random: () => 0.1,
      botChooser: scripted({ 0: "d2d4" }),
    });
    const start = await botMatch(h);
    expect(start.yourColor).toBe("black");
    expect(start.moves).toEqual([]);
    h.clock.now += 30_000;
    expect((await h.service.getMatch("alice", start.id)).moves).toEqual(["d2d4"]);
  });

  it("charges the bot only its think time, not the delay in noticing", async () => {
    const h = harness({
      botFillPolicy: BOT_AFTER_20S,
      random: BOT_IS_BLACK,
      botChooser: scripted({ 1: "e7e5", 3: "g8f6" }),
    });
    const start = await botMatch(h);
    await h.play(start, "e2e4");
    h.clock.now += 120_000;
    const after = await h.service.getMatch("alice", start.id);
    expect(after.clock.blackMs).toBeGreaterThan(299_000 - 15_000);
    expect(after.clock.blackMs).toBeLessThanOrEqual(300_000);
    // The human's clock starts only now, and their deadline is a full clock away.
    expect(after.clock.whiteMs).toBe(300_000);
    expect(Date.parse(after.clock.turnStartedAt)).toBe(h.clock.now);
    expect(Date.parse(after.clock.deadlineAt as string)).toBe(h.clock.now + 300_000);
  });

  it("is applied by the advance handler and reports a bot actor", async () => {
    const h = harness({
      botFillPolicy: BOT_AFTER_20S,
      random: BOT_IS_BLACK,
      botChooser: scripted({ 1: "e7e5" }),
    });
    const start = await botMatch(h);
    await h.play(start, "e2e4");
    h.clock.now += 60_000;
    const outcome = await h.service.advance({ gameId: "chess", kind: "match", id: start.id });
    expect(outcome.subjectKind).toBe("bot");
    expect((await h.service.getMatch("alice", start.id)).moves).toHaveLength(2);
    // Advancing again finds nothing due.
    const again = await h.service.advance({ gameId: "chess", kind: "match", id: start.id });
    expect(again.subjectKind).toBe("human");
    expect(h.published.filter((e) => e.type === "move")).toHaveLength(2);
  });

  it("declines a pending draw offer when it moves", async () => {
    const h = harness({
      botFillPolicy: BOT_AFTER_20S,
      random: BOT_IS_BLACK,
      botChooser: scripted({ 1: "e7e5", 3: "b8c6" }),
    });
    const start = await botMatch(h);
    let match = await h.play(start, "e2e4");
    h.clock.now += 30_000;
    match = await h.service.getMatch("alice", start.id);
    match = await h.play(match, "g1f3");
    match = await h.service.offerDraw("alice", start.id);
    expect(match.drawOfferBy).toBe("white");
    h.clock.now += 30_000;
    const later = await h.service.getMatch("alice", start.id);
    expect(later.drawOfferBy).toBeNull();
    expect(later.status).toBe("active");
    const events = await h.service.getEvents("alice", start.id, 0);
    expect(events.map((e) => e.type)).toContain("draw_declined");
  });

  it("accepts a rematch at once, keeping the persona and swapping colours", async () => {
    const h = harness({
      botFillPolicy: BOT_AFTER_20S,
      random: BOT_IS_BLACK,
      botChooser: FOOLS_MATE,
    });
    const start = await botMatch(h);
    let match = await h.play(start, "f2f3");
    h.clock.now += 30_000;
    match = await h.service.getMatch("alice", start.id);
    match = await h.play(match, "g2g4");
    h.clock.now += 30_000;
    expect((await h.service.getMatch("alice", start.id)).status).toBe("finished");
    const next = await h.service.offerRematch("alice", start.id);
    expect(next.id).not.toBe(start.id);
    expect(next).toMatchObject({ rated: false, origin: "rematch", yourColor: "black" });
    expect(next.white.nickname).toBe(start.black.nickname);
    // The same opponent: the bot's uid does not change with the match id, as a person's never does.
    expect(next.white.uid).toBe(start.black.uid);
    expect(leakage(next)).toEqual([]);
  });
});

describe("a bot match is unrated", () => {
  it("changes no rating and counts no game, even when the bot mates", async () => {
    const h = harness({
      botFillPolicy: BOT_AFTER_20S,
      random: BOT_IS_BLACK,
      botChooser: FOOLS_MATE,
    });
    const before = await h.service.getProfile("alice");
    const start = await botMatch(h);
    let match = await h.play(start, "f2f3");
    h.clock.now += 30_000;
    match = await h.service.getMatch("alice", start.id);
    match = await h.play(match, "g2g4");
    h.clock.now += 30_000;
    const done = await h.service.getMatch("alice", start.id);
    expect(done).toMatchObject({ status: "finished", result: "0-1", reason: "checkmate" });
    expect(done.ratingChange).toBeNull();
    expect(await h.service.getProfile("alice")).toMatchObject({
      rating: before.rating,
      games: before.games,
    });
    // The bot has no player row at all.
    const players = h.snapshot().players;
    expect(Array.from(players.keys())).toEqual(["alice"]);
  });

  it("also leaves a resigned or aborted bot match unrated", async () => {
    const h = harness({ botFillPolicy: BOT_AFTER_20S, random: BOT_IS_BLACK });
    const start = await botMatch(h);
    const after = await h.service.resign("alice", start.id);
    expect(after).toMatchObject({ status: "finished", result: "0-1", reason: "resign" });
    expect(after.ratingChange).toBeNull();
    expect((await h.service.getProfile("alice")).games).toBe(0);
  });

  it("refuses to start a rated match with a bot", async () => {
    const h = harness();
    await expect(
      h.store.transact((tx) =>
        startMatch(tx, newCtx(T0), {
          id: "m",
          whiteUid: "alice",
          blackUid: "ab".repeat(14),
          baseSeconds: 300,
          incrementSeconds: 0,
          rated: true,
          origin: "quickmatch",
          bot: { color: "black", persona: { name: "Mira", avatarId: "default", rating: 1200 } },
        }),
      ),
    ).rejects.toThrow("never plays a rated match");
  });
});

describe("deadlines and telemetry of a bot match", () => {
  it("keeps one deadline row per live subject and clears it when the subject ends", async () => {
    const h = harness({
      botFillPolicy: BOT_AFTER_20S,
      random: BOT_IS_BLACK,
      botChooser: scripted({ 1: "e7e5" }),
    });
    const ticket = await h.service.createTicket("alice", UNRATED);
    const rows = h.scheduler.all();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ gameId: "chess", kind: "ticket", id: ticket.id });
    // Due at the bot-fill time (20 s), not at the 120 s expiry.
    expect(Date.parse(rows[0]?.dueAt as string)).toBe(T0 + 10_000);

    h.clock.now += 20_000;
    const matched = await h.service.getTicket("alice", ticket.id);
    const live = h.scheduler.all();
    expect(live.map((row) => row.kind)).toEqual(["match"]);
    // A human to move: the clock's first-move window.
    expect(live[0]?.id).toBe(matched.matchId);

    const start = await h.service.getMatch("alice", matched.matchId as string);
    await h.play(start, "e2e4");
    const [row] = h.scheduler.all();
    // The bot's reply is due long before the clock would flag anyone.
    expect(Date.parse(row?.dueAt as string)).toBeLessThan(h.clock.now + 15_000);

    await h.service.resign("alice", start.id);
    expect(h.scheduler.all()).toEqual([]);
  });

  it("records ticket, bot and match events; the bot's own actions are tagged bot", async () => {
    const h = harness({
      botFillPolicy: BOT_AFTER_20S,
      random: BOT_IS_BLACK,
      botChooser: scripted({}),
    });
    const match = await botMatch(h);
    await h.service.resign("alice", match.id);
    const names = h.telemetry.events.map((event) => event.event);
    expect(names).toEqual(
      expect.arrayContaining(["ticket_created", "bot_filled", "matched", "match_started"]),
    );
    expect(names).toContain("match_ended");
    // The bot won (the human resigned): the admin report's bot win rate reads these two fields.
    expect(h.telemetry.named("match_ended")[0]).toMatchObject({
      subjectKind: "human",
      meta: { botSeats: 1, humanWon: false, botDifficulty: expect.any(String) },
    });
    const filled = h.telemetry.named("bot_filled")[0];
    expect(filled).toMatchObject({ subjectKind: "bot", valueMs: 20_000 });
    const started = h.telemetry.named("match_started")[0];
    expect(started).toMatchObject({ subjectKind: "human", meta: { botSeats: 1, rated: false } });
    // Everything about the person stays human.
    expect(h.telemetry.named("matched")[0]?.subjectKind).toBe("human");
  });

  it("derives the match deadline from the stored row", async () => {
    const h = harness({
      botFillPolicy: BOT_AFTER_20S,
      random: BOT_IS_BLACK,
      botChooser: scripted({ 1: "e7e5" }),
    });
    const start = await botMatch(h);
    await h.play(start, "e2e4");
    const record = h.snapshot().matches.get(start.id);
    const due = chessMatchDeadline(record as NonNullable<typeof record>);
    expect(due).toMatchObject({ gameId: "chess", kind: "match", id: start.id });
  });
});
