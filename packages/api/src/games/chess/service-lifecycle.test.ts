import { describe, expect, it } from "vitest";
import { CHAT_PHRASES } from "./contracts";
import { harness } from "./test-helpers";

describe("abort, resign, draw, rematch, chat", () => {
  it("abort is allowed before both sides moved, unrated, by either player", async () => {
    const h = harness();
    const start = await h.startMatch(
      "alice",
      "bob",
      { baseSeconds: 300, incrementSeconds: 0 },
      true,
    );
    const one = await h.play(start, "e2e4");
    const aborted = await h.service.abort("bob", one.id); // only one ply played
    expect(aborted.status).toBe("aborted");
    expect(aborted.result).toBeNull();
    expect(aborted.reason).toBe("aborted");
    expect(aborted.ratingChange).toBeNull();
    expect((await h.service.getProfile("alice")).rating).toBe(1200);
    expect((await h.service.getProfile("alice")).games).toBe(0);
    await expect(h.service.abort("alice", one.id)).rejects.toMatchObject({
      code: "chess_match_not_active",
    });
  });

  it("abort is refused once both sides have moved", async () => {
    const h = harness();
    const start = await h.startMatch("alice", "bob");
    const two = await h.playAll(start, ["e2e4", "e7e5"]);
    await expect(h.service.abort("alice", two.id)).rejects.toMatchObject({
      code: "chess_abort_not_allowed",
      status: 409,
    });
  });

  it("resign ends the game for the opponent and settles Elo for rated games", async () => {
    const h = harness();
    const start = await h.startMatch(
      "alice",
      "bob",
      { baseSeconds: 300, incrementSeconds: 0 },
      true,
    );
    const done = await h.service.resign("alice", start.id);
    expect(done.result).toBe("0-1");
    expect(done.reason).toBe("resign");
    expect(done.ratingChange).toEqual({ white: -16, black: 16 });
    expect(await h.service.getProfile("alice")).toMatchObject({ rating: 1184, games: 1 });
    expect(await h.service.getProfile("bob")).toMatchObject({ rating: 1216, games: 1 });
  });

  it("casual games leave ratings alone", async () => {
    const h = harness();
    const start = await h.startMatch("alice", "bob");
    const done = await h.service.resign("bob", start.id);
    expect(done.ratingChange).toBeNull();
    expect(await h.service.getProfile("alice")).toMatchObject({ rating: 1200, games: 0 });
  });

  it("draw offer, decline, re-offer and accept", async () => {
    const h = harness();
    const start = await h.startMatch("alice", "bob");
    await expect(h.service.offerDraw("alice", start.id)).rejects.toMatchObject({
      code: "chess_draw_not_allowed",
    });
    const two = await h.playAll(start, ["e2e4", "e7e5"]);
    const offered = await h.service.offerDraw("alice", two.id);
    expect(offered.drawOfferBy).toBe("white");
    await expect(h.service.respondDraw("alice", two.id, true)).rejects.toMatchObject({
      code: "chess_no_draw_offer",
    });
    const declined = await h.service.respondDraw("bob", two.id, false);
    expect(declined.drawOfferBy).toBeNull();
    await h.service.offerDraw("bob", two.id);
    const drawn = await h.service.respondDraw("alice", two.id, true);
    expect(drawn.result).toBe("1/2-1/2");
    expect(drawn.reason).toBe("draw_agreement");
    const types = (await h.service.getEvents("alice", two.id, 0)).map((e) => e.type);
    expect(types).toEqual([
      "started",
      "move",
      "move",
      "draw_offered",
      "draw_declined",
      "draw_offered",
      "ended",
    ]);
  });

  it("a move withdraws a pending draw offer", async () => {
    const h = harness();
    const start = await h.startMatch("alice", "bob");
    const two = await h.playAll(start, ["e2e4", "e7e5"]);
    const offered = await h.service.offerDraw("alice", two.id);
    const moved = await h.play(offered, "g1f3");
    expect(moved.drawOfferBy).toBeNull();
  });

  it("rematch: offer, accept creates a colour-swapped match with the same control", async () => {
    const h = harness();
    const control = { baseSeconds: 180, incrementSeconds: 2 };
    const start = await h.startMatch("alice", "bob", control, true);
    await expect(h.service.offerRematch("alice", start.id)).rejects.toMatchObject({
      code: "chess_rematch_not_available",
    });
    await h.service.resign("alice", start.id);
    const offered = await h.service.offerRematch("alice", start.id);
    expect(offered.rematch.offeredBy).toBe("white");
    await expect(h.service.acceptRematch("alice", start.id)).rejects.toMatchObject({
      code: "chess_rematch_not_available",
    });
    const next = await h.service.acceptRematch("bob", start.id);
    expect(next.id).not.toBe(start.id);
    expect(next.white.uid).toBe("bob");
    expect(next.black.uid).toBe("alice");
    expect(next.timeControl).toEqual(control);
    expect(next.rated).toBe(true);
    expect(next.origin).toBe("rematch");
    expect((await h.service.getMatch("alice", start.id)).rematch.matchId).toBe(next.id);
    await expect(h.service.acceptRematch("bob", start.id)).rejects.toMatchObject({
      code: "chess_rematch_not_available",
    });
  });

  it("chat accepts only preset phrase ids, bumps seq, and is capped per player", async () => {
    const h = harness();
    const start = await h.startMatch("alice", "bob");
    const chatted = await h.service.sendChat("alice", start.id, "good_luck");
    expect(chatted.seq).toBe(start.seq + 1);
    const events = await h.service.getEvents("bob", start.id, start.seq);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      type: "chat",
      payload: { by: "white", phrase: "good_luck" },
    });
    await expect(h.service.sendChat("alice", start.id, "free text" as never)).rejects.toMatchObject(
      { code: "chess_invalid_request" },
    );
    await expect(h.service.sendChat("mallory", start.id, "good_luck")).rejects.toMatchObject({
      code: "chess_not_a_player",
    });
    expect(CHAT_PHRASES).toContain("good_game");
    for (let i = 0; i < 19; i++) await h.service.sendChat("alice", start.id, "nice_move");
    await expect(h.service.sendChat("alice", start.id, "nice_move")).rejects.toMatchObject({
      code: "chess_chat_limit",
      status: 429,
    });
  });
});

describe("event log", () => {
  it("every state change appends exactly one event with strictly increasing, gap-free seq", async () => {
    const h = harness();
    const start = await h.startMatch(
      "alice",
      "bob",
      { baseSeconds: 300, incrementSeconds: 0 },
      true,
    );
    let m = await h.play(start, "e2e4");
    m = await h.play(m, "e7e5");
    m = await h.service.offerDraw("alice", m.id);
    m = await h.service.sendChat("bob", m.id, "thanks");
    m = await h.service.respondDraw("bob", m.id, false);
    m = await h.service.resign("bob", m.id);
    const events = await h.service.getEvents("alice", m.id, 0);
    expect(events.map((e) => e.seq)).toEqual(events.map((_, i) => i + 1));
    expect(events[events.length - 1]?.seq).toBe(m.seq);
    expect(events.map((e) => e.type)).toEqual([
      "started",
      "move",
      "move",
      "draw_offered",
      "chat",
      "draw_declined",
      "ended",
    ]);
    // Replay: afterSeq returns only the tail.
    expect((await h.service.getEvents("alice", m.id, 5)).map((e) => e.seq)).toEqual([6, 7]);
    // The publisher got the same events, in order, after commit.
    expect(h.published.filter((e) => e.matchId === m.id).map((e) => e.seq)).toEqual(
      events.map((e) => e.seq),
    );
  });

  it("a failed request writes nothing and publishes nothing (rolled back)", async () => {
    const h = harness();
    const start = await h.startMatch("alice", "bob");
    const before = h.published.length;
    await h.service.resign("mallory", start.id).catch(() => undefined);
    await h.service
      .submitMove("alice", start.id, {
        clientMoveId: "bad-move-1",
        uci: "e2e5",
        expectedSeq: start.seq,
        thinkMs: undefined,
      })
      .catch(() => undefined);
    expect(h.published.length).toBe(before);
    expect((await h.service.getEvents("alice", start.id, 0)).length).toBe(start.seq);
  });

  it("a throwing publisher never fails the request", async () => {
    const h = harness();
    const start = await h.startMatch("alice", "bob");
    const { ChessService } = await import("./service");
    const svc = new ChessService({
      store: h.store,
      now: () => h.clock.now,
      publisher: {
        publish() {
          throw new Error("redis down");
        },
      },
    });
    const next = await svc.sendChat("alice", start.id, "good_luck");
    expect(next.seq).toBe(start.seq + 1);
  });
});
