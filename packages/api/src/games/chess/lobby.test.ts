import { describe, expect, it } from "vitest";
import { harness, T0 } from "./test-helpers";

const CONTROL = { baseSeconds: 180, incrementSeconds: 2 };

describe("rooms", () => {
  it("creates a 6-character code with an invite payload and joins by code (case-insensitive)", async () => {
    const h = harness();
    const room = await h.service.createRoom("alice", {
      ...CONTROL,
      rated: false,
      hostColor: "black",
    });
    expect(room.code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(room.invite).toMatchObject({ v: 1, game: "chess", code: room.code });
    expect(room.status).toBe("open");
    expect((await h.service.getRoom(room.code.toLowerCase())).host.uid).toBe("alice");

    const joined = await h.service.joinRoom("bob", ` ${room.code.toLowerCase()} `);
    expect(joined.room.status).toBe("matched");
    expect(joined.room.matchId).toBe(joined.match.id);
    expect(joined.match.black.uid).toBe("alice"); // host asked for black
    expect(joined.match.white.uid).toBe("bob");
    expect(joined.match.origin).toBe("room");
    expect(joined.match.timeControl).toEqual(CONTROL);
  });

  it("rejects joining your own room, an unknown code, a used code, a cancelled and an expired room", async () => {
    const h = harness();
    const room = await h.service.createRoom("alice", {
      ...CONTROL,
      rated: false,
      hostColor: "random",
    });
    await expect(h.service.joinRoom("alice", room.code)).rejects.toMatchObject({
      code: "chess_own_room",
    });
    await expect(h.service.joinRoom("bob", "ZZZZZZ")).rejects.toMatchObject({
      code: "chess_room_not_found",
      status: 404,
    });
    await expect(h.service.joinRoom("bob", "abc")).rejects.toMatchObject({
      code: "chess_invalid_request",
    });
    await h.service.joinRoom("bob", room.code);
    await expect(h.service.joinRoom("carol", room.code)).rejects.toMatchObject({
      code: "chess_room_unavailable",
    });

    const cancelled = await h.service.createRoom("alice", {
      ...CONTROL,
      rated: false,
      hostColor: "random",
    });
    await expect(h.service.cancelRoom("bob", cancelled.code)).rejects.toMatchObject({
      status: 403,
    });
    expect((await h.service.cancelRoom("alice", cancelled.code)).status).toBe("cancelled");
    await expect(h.service.joinRoom("bob", cancelled.code)).rejects.toMatchObject({
      code: "chess_room_unavailable",
    });

    const stale = await h.service.createRoom("alice", {
      ...CONTROL,
      rated: false,
      hostColor: "random",
    });
    h.clock.now = T0 + 15 * 60_000;
    await expect(h.service.joinRoom("bob", stale.code)).rejects.toMatchObject({
      code: "chess_room_unavailable",
    });
    expect((await h.service.getRoom(stale.code)).status).toBe("expired");
  });

  it("the sweep expires open rooms that outlived their TTL", async () => {
    const h = harness();
    await h.service.createRoom("alice", { ...CONTROL, rated: false, hostColor: "random" });
    h.clock.now += 15 * 60_000;
    expect((await h.service.sweep()).expiredRooms).toBe(1);
    expect((await h.service.sweep()).expiredRooms).toBe(0);
  });
});

describe("quick match", () => {
  it("pairs two players with the same time control", async () => {
    const h = harness();
    const first = await h.service.createTicket("alice", { ...CONTROL, rated: true });
    expect(first.status).toBe("waiting");
    const second = await h.service.createTicket("bob", { ...CONTROL, rated: true });
    expect(second.status).toBe("matched");
    expect(second.matchId).toBeTruthy();
    const polled = await h.service.getTicket("alice", first.id);
    expect(polled.status).toBe("matched");
    expect(polled.matchId).toBe(second.matchId);
    const match = await h.service.getMatch("alice", second.matchId as string);
    expect(match.origin).toBe("quickmatch");
    expect(match.rated).toBe(true);
    expect(new Set([match.white.uid, match.black.uid])).toEqual(new Set(["alice", "bob"]));
  });

  it("never pairs different time controls or rated with casual", async () => {
    const h = harness();
    await h.service.createTicket("alice", { baseSeconds: 180, incrementSeconds: 2, rated: true });
    const other = await h.service.createTicket("bob", {
      baseSeconds: 300,
      incrementSeconds: 0,
      rated: true,
    });
    const casual = await h.service.createTicket("carol", {
      baseSeconds: 180,
      incrementSeconds: 2,
      rated: false,
    });
    const bump = await h.service.createTicket("dave", {
      baseSeconds: 180,
      incrementSeconds: 3,
      rated: true,
    });
    expect([other.status, casual.status, bump.status]).toEqual(["waiting", "waiting", "waiting"]);
    h.clock.now += 60_000;
    expect((await h.service.sweep()).paired).toBe(0);
  });

  it("never pairs a player with themselves and replaces their older ticket", async () => {
    const h = harness();
    const a = await h.service.createTicket("alice", { ...CONTROL, rated: true });
    const again = await h.service.createTicket("alice", { ...CONTROL, rated: true });
    expect(again.status).toBe("waiting");
    expect((await h.service.getTicket("alice", a.id)).status).toBe("cancelled");
  });

  it("widens the rating window over time", async () => {
    const h = harness();
    // Give alice 1500 by winning rated games against fresh 1200 players would be slow;
    // seed ratings through the store instead.
    await h.store.transact(async (tx) => {
      const now = new Date(h.clock.now);
      await tx.insertPlayerIfMissing({
        uid: "alice",
        nickname: "Alice",
        rating: 1500,
        games: 40,
        createdAt: now,
        updatedAt: now,
      });
      await tx.insertPlayerIfMissing({
        uid: "bob",
        nickname: "Bob",
        rating: 1200,
        games: 40,
        createdAt: now,
        updatedAt: now,
      });
    });
    const a = await h.service.createTicket("alice", { ...CONTROL, rated: true });
    const b = await h.service.createTicket("bob", { ...CONTROL, rated: true });
    expect([a.window, b.status]).toEqual([100, "waiting"]); // 300 apart, window 100
    h.clock.now += 20_000; // window 100 + 50 * 4 = 300
    const paired = await h.service.getTicket("bob", b.id);
    expect(paired.status).toBe("matched");
  });

  it("only the owner can poll or cancel; matched tickets cannot be cancelled; stale ones expire", async () => {
    const h = harness();
    const a = await h.service.createTicket("alice", { ...CONTROL, rated: true });
    await expect(h.service.getTicket("bob", a.id)).rejects.toMatchObject({ status: 404 });
    await expect(h.service.cancelTicket("bob", a.id)).rejects.toMatchObject({ status: 404 });
    expect((await h.service.cancelTicket("alice", a.id)).status).toBe("cancelled");

    const c = await h.service.createTicket("carol", { ...CONTROL, rated: true });
    const d = await h.service.createTicket("dave", { ...CONTROL, rated: true });
    expect(d.status).toBe("matched");
    await expect(h.service.cancelTicket("carol", c.id)).rejects.toMatchObject({
      code: "chess_ticket_not_cancellable",
    });

    const e = await h.service.createTicket("erin", {
      baseSeconds: 600,
      incrementSeconds: 0,
      rated: true,
    });
    h.clock.now += 120_000;
    expect((await h.service.getTicket("erin", e.id)).status).toBe("expired");
  });

  it("the sweep pairs tickets that were created concurrently", async () => {
    const h = harness();
    await h.store.transact(async (tx) => {
      const now = new Date(h.clock.now);
      for (const uid of ["alice", "bob"]) {
        await tx.insertTicket({
          id: `t-${uid}`,
          uid,
          baseSeconds: 180,
          incrementSeconds: 2,
          rated: true,
          rating: 1200,
          status: "waiting",
          matchId: null,
          createdAt: now,
          updatedAt: now,
        });
      }
    });
    expect((await h.service.sweep()).paired).toBe(1);
    expect((await h.service.getTicket("bob", "t-bob")).status).toBe("matched");
  });
});

describe("profile", () => {
  it("auto-creates a profile with a default nickname and lets the player rename", async () => {
    const h = harness();
    const profile = await h.service.getProfile("firebase-uid-1");
    expect(profile).toMatchObject({ rating: 1200, games: 0, provisional: true });
    expect(profile.nickname).toMatch(/^Player\d{4}$/);
    const renamed = await h.service.setNickname("firebase-uid-1", { nickname: "  Shah  Mat " });
    expect(renamed.nickname).toBe("Shah Mat");
    await expect(h.service.setNickname("firebase-uid-1", { nickname: "x" })).rejects.toMatchObject({
      code: "chess_invalid_request",
    });
    // Three characters is the shortest allowed, two is not (the client enforces the same range).
    await expect(h.service.setNickname("firebase-uid-1", { nickname: "ab" })).rejects.toMatchObject(
      {
        code: "chess_invalid_request",
      },
    );
    expect((await h.service.setNickname("firebase-uid-1", { nickname: "abc" })).nickname).toBe(
      "abc",
    );
    await expect(
      h.service.setNickname("firebase-uid-1", { nickname: "<script>" }),
    ).rejects.toMatchObject({
      code: "chess_invalid_request",
    });
  });
});
