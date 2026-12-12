import { describe, expect, it } from "vitest";
import { DrizzleChessStore } from "./drizzle-store";
import { NicknameTakenError } from "./store";
import { harness, seededRandom } from "./test-helpers";
import { usernameScenarios } from "./username-scenarios";

/**
 * Runs the real Drizzle adapter against an isolated PostgreSQL database that
 * already has migration 0013 applied. Skipped unless CHESS_TEST_DATABASE_URL
 * is set (never point it at a shared or remote database).
 */
const url = process.env.CHESS_TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;
const suite = describe.skipIf(!url);

/**
 * Rooms persist in the database, so a fixed PRNG seed would replay the same
 * room codes on every run and exhaust createRoom's retries. Seed per harness.
 */
const runRandom = () => seededRandom((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) | 0);

const suffix = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

suite("Chess Drizzle store on PostgreSQL", () => {
  it("plays a rated game to checkmate, persisting events, ratings and timestamps", async () => {
    const h = harness({ store: new DrizzleChessStore(), random: runRandom() });
    const id = suffix();
    const [white, black] = [`w-${id}`, `b-${id}`];
    const start = await h.startMatch(white, black, { baseSeconds: 180, incrementSeconds: 2 }, true);
    const end = await h.playAll(start, ["f2f3", "e7e5", "g2g4", "d8h4"], 1_500);
    expect(end).toMatchObject({ status: "finished", result: "0-1", reason: "checkmate" });
    expect(end.ratingChange).toEqual({ white: -16, black: 16 });
    const events = await h.service.getEvents(white, start.id, 0);
    expect(events.map((e) => e.seq)).toEqual([1, 2, 3, 4, 5, 6]);
    const reread = await h.service.getMatch(white, start.id);
    expect(reread.clock.turnStartedAt).toBe(end.clock.turnStartedAt);
    expect(reread.clock.whiteMs).toBe(end.clock.whiteMs);
    expect(await h.service.getProfile(black)).toMatchObject({ rating: 1216, games: 1 });
  });

  it("serialises concurrent identical and competing moves on the match row", async () => {
    const h = harness({ store: new DrizzleChessStore(), random: runRandom() });
    const id = suffix();
    const [white, black] = [`w-${id}`, `b-${id}`];
    const start = await h.startMatch(white, black);
    const input = (clientMoveId: string, uci: string) => ({
      clientMoveId,
      uci,
      expectedSeq: start.seq,
      thinkMs: undefined,
    });
    const same = await Promise.all([
      h.service.submitMove(white, start.id, input("same-id-0001", "e2e4")),
      h.service.submitMove(white, start.id, input("same-id-0001", "e2e4")),
    ]);
    expect(same.map((r) => r.duplicate).sort()).toEqual([false, true]);
    const events = await h.service.getEvents(white, start.id, 0);
    expect(events.filter((e) => e.type === "move")).toHaveLength(1);

    const race = await h.service.createRoom(white, {
      baseSeconds: 300,
      incrementSeconds: 0,
      rated: false,
      hostColor: "white",
    });
    const joins = await Promise.allSettled([
      h.service.joinRoom(`g1-${id}`, race.code),
      h.service.joinRoom(`g2-${id}`, race.code),
    ]);
    expect(joins.filter((j) => j.status === "fulfilled")).toHaveLength(1);
  });

  it("pairs quick-match tickets and the sweep flags overdue matches", async () => {
    const h = harness({ store: new DrizzleChessStore(), random: runRandom() });
    const id = suffix();
    const control = { baseSeconds: 17, incrementSeconds: 0, rated: false };
    const a = await h.service.createTicket(`qa-${id}`, control);
    const b = await h.service.createTicket(`qb-${id}`, control);
    expect(a.status).toBe("waiting");
    expect(b.status).toBe("matched");
    const matchId = b.matchId as string;
    let m = await h.service.getMatch(`qa-${id}`, matchId);
    m = await h.playAll(m, ["e2e4", "e7e5"].slice(0, 0)); // no-op, keeps types simple
    const mover = m.turn === "white" ? m.white.uid : m.black.uid;
    const other = mover === m.white.uid ? m.black.uid : m.white.uid;
    m = (
      await h.service.submitMove(mover, matchId, {
        clientMoveId: `sw-${id}-1`,
        uci: "e2e4",
        expectedSeq: m.seq,
        thinkMs: undefined,
      })
    ).match;
    m = (
      await h.service.submitMove(other, matchId, {
        clientMoveId: `sw-${id}-2`,
        uci: "e7e5",
        expectedSeq: m.seq,
        thinkMs: undefined,
      })
    ).match;
    h.clock.now += 17_000;
    const swept = await h.service.sweep();
    expect(swept.timedOut).toBeGreaterThanOrEqual(1);
    expect((await h.service.getMatch(other, matchId)).reason).toBe("timeout");
  });
  it("settles concurrent rated endings for one player without losing a rating update", async () => {
    const h = harness({ store: new DrizzleChessStore(), random: runRandom() });
    const id = suffix();
    const shared = `p-${id}`;
    const [opponentA, opponentB] = [`oa-${id}`, `ob-${id}`];
    // Swapped colours so the naive white-then-black lock order would deadlock.
    const first = await h.startMatch(shared, opponentA, undefined, true);
    const second = await h.startMatch(opponentB, shared, undefined, true);
    const results = await Promise.allSettled([
      h.service.resign(shared, first.id),
      h.service.resign(opponentB, second.id),
    ]);
    expect(results.map((r) => r.status)).toEqual(["fulfilled", "fulfilled"]);
    // Settlement is serial from the locked current rating, so the second game
    // starts from 1184 or 1216: loss then win = 1201, win then loss = 1199.
    // A lost update would leave games at 1 and the rating at 1184 or 1216.
    const profile = await h.service.getProfile(shared);
    expect(profile.games).toBe(2);
    expect([1199, 1201]).toContain(profile.rating);
  });
  it("deletes an account: forfeits, cancels open work and anonymises history in Postgres", async () => {
    const h = harness({ store: new DrizzleChessStore(), random: runRandom() });
    const id = suffix();
    const [leaver, opponent] = [`del-${id}`, `opp-${id}`];
    await h.service.setNickname(leaver, { nickname: `Lv${id}` });
    await h.service.setNickname(opponent, { nickname: `Op${id}` });
    const active = await h.startMatch(leaver, opponent, undefined, true);
    const done = await h.startMatch(opponent, leaver);
    await h.service.resign(opponent, done.id);
    const room = await h.service.createRoom(leaver, {
      baseSeconds: 300,
      incrementSeconds: 0,
      rated: false,
      hostColor: "white",
    });
    const ticket = await h.service.createTicket(leaver, {
      baseSeconds: 23,
      incrementSeconds: 0,
      rated: false,
    });

    await h.service.deleteAccount(leaver);
    await h.service.deleteAccount(leaver);

    const forfeited = await h.service.getMatch(opponent, active.id);
    expect(forfeited).toMatchObject({ status: "finished", result: "0-1", reason: "resign" });
    expect(forfeited.white.nickname).toBe("Deleted player");
    expect(forfeited.white.uid).not.toBe(leaver);
    expect(forfeited.pgn).toContain('[White "Deleted player"]');
    expect(forfeited.pgn).not.toContain(`Lv${id}`);
    const older = await h.service.getMatch(opponent, done.id);
    expect(older.black.nickname).toBe("Deleted player");
    expect(older.pgn).toContain('[Black "Deleted player"]');
    const events = await h.service.getEvents(opponent, active.id, 0);
    expect(JSON.stringify(events)).not.toContain(leaver);
    expect(events[0]?.payload).toMatchObject({ white: { nickname: "Deleted player" } });
    expect((await h.service.getRoom(room.code)).status).toBe("cancelled");
    expect((await h.service.getTicket(leaver, ticket.id).catch((e) => e)).status).toBe(404);
    expect(await h.service.listActive(opponent)).toEqual([]);
  });

  describe("usernames", () => {
    usernameScenarios(
      () => harness({ store: new DrizzleChessStore(), random: runRandom() }),
      () => Math.random().toString(36).slice(2, 7),
    );

    it("rejects a duplicate at the database even when the service check is skipped", async () => {
      const store = new DrizzleChessStore();
      const name = `Db${suffix()}`.slice(0, 20);
      const now = new Date();
      const row = (uid: string, nickname: string) => ({
        uid,
        nickname,
        rating: 1200,
        games: 0,
        createdAt: now,
        updatedAt: now,
      });
      await store.transact(async (tx) => {
        await tx.insertPlayerIfMissing(row(`u1-${suffix()}`, name));
      });
      await expect(
        store.transact(async (tx) => {
          await tx.insertPlayerIfMissing(row(`u2-${suffix()}`, name.toUpperCase()));
        }),
      ).rejects.toBeInstanceOf(NicknameTakenError);
    });
  });
});
