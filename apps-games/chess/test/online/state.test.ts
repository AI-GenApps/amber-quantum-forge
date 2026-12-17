import { describe, expect, it } from "vitest";
import { clockFromMatch, deadlineLeft, remainingOf } from "../../src/online/clock";
import { applyEvent, matchFromWire, sansOf } from "../../src/online/match-state";
import type { WireEvent } from "../../src/online/wire";
import { wireMatch } from "./helpers";

const ISO = "2026-12-11T12:00:00.000Z";
const event = (seq: number, type: WireEvent["type"], payload: WireEvent["payload"]): WireEvent => ({
  matchId: "match-1",
  seq,
  type,
  actorUid: null,
  clientId: null,
  payload,
  createdAt: ISO,
});

describe("a snapshot older than the state held", () => {
  it("is ignored, so a read that was in flight cannot undo newer events", () => {
    const held = matchFromWire(wireMatch({ seq: 3, moves: ["e2e4", "e7e5"] }), 0);
    expect(matchFromWire(wireMatch({ seq: 1 }), 5, held)).toBe(held);
    expect(matchFromWire(wireMatch({ seq: 3, moves: ["e2e4", "e7e5"] }), 5, held).seq).toBe(3);
    expect(matchFromWire(wireMatch({ seq: 4, moves: ["e2e4", "e7e5", "g1f3"] }), 5, held).seq).toBe(
      4,
    );
  });

  it("does not hold back a different match", () => {
    const held = matchFromWire(wireMatch({ seq: 9 }), 0);
    expect(matchFromWire(wireMatch({ id: "match-2", seq: 1 }), 5, held).id).toBe("match-2");
  });
});

describe("server clock interpolation", () => {
  const running = wireMatch({
    moves: ["e2e4", "e7e5"],
    turn: "white",
    clock: {
      whiteMs: 100_000,
      blackMs: 90_000,
      running: true,
      turnStartedAt: "2026-12-11T12:00:00.000Z",
      deadlineAt: "2026-12-11T12:01:40.000Z",
      serverNow: "2026-12-11T12:00:02.000Z",
    },
  });

  it("ages the numbers by what the server says elapsed plus local time since receipt", () => {
    const clock = clockFromMatch(running, 5_000);
    expect(remainingOf(clock, "white", 5_000)).toBe(98_000);
    expect(remainingOf(clock, "white", 8_000)).toBe(95_000);
    expect(remainingOf(clock, "black", 8_000)).toBe(90_000);
  });

  it("never goes below zero and ignores a local clock that runs backwards", () => {
    const clock = clockFromMatch(running, 5_000);
    expect(remainingOf(clock, "white", 1_000_000)).toBe(0);
    expect(remainingOf(clock, "white", 0)).toBe(98_000);
  });

  it("holds both clocks until the first move window is over", () => {
    const waiting = wireMatch();
    const clock = clockFromMatch(waiting, 0);
    expect(remainingOf(clock, "white", 30_000)).toBe(300_000);
    expect(deadlineLeft(clock, 20_000)).toBe(40_000);
  });

  it("has no clock for an untimed game", () => {
    const untimed = clockFromMatch(
      wireMatch({ timeControl: { baseSeconds: 0, incrementSeconds: 0 } }),
      0,
    );
    expect(remainingOf(untimed, "white", 0)).toBeNull();
  });
});

describe("match state", () => {
  it("replays SAN from coordinate moves and stops at nonsense", () => {
    expect(sansOf(["e2e4", "e7e5", "g1f3"])).toEqual(["e4", "e5", "Nf3"]);
    expect(sansOf(["e2e4", "a1a8"])).toEqual(["e4"]);
  });

  it("applies the next move event and flips the turn", () => {
    const start = matchFromWire(wireMatch(), 0);
    const next = applyEvent(
      start,
      event(2, "move", {
        uci: "e2e4",
        san: "e4",
        color: "white",
        fen: "x",
        whiteMs: 299_000,
        blackMs: 300_000,
      }),
      false,
      10,
    );
    expect(next.seq).toBe(2);
    expect(next.moves).toEqual(["e2e4"]);
    expect(next.turn).toBe("black");
    expect(next.clock.whiteMs).toBe(299_000);
  });

  it("lets a replayed event add only chat", () => {
    const start = matchFromWire(wireMatch({ seq: 5 }), 0);
    const replayedMove = applyEvent(
      start,
      event(3, "move", { uci: "e2e4", color: "white" }),
      true,
      1,
    );
    expect(replayedMove).toBe(start);
    const chat = applyEvent(start, event(4, "chat", { by: "black", phrase: "good_luck" }), true, 1);
    expect(chat.chat).toEqual([{ seq: 4, by: "black", phrase: "good_luck" }]);
    expect(chat.seq).toBe(5);
    const again = applyEvent(chat, event(4, "chat", { by: "black", phrase: "good_luck" }), true, 1);
    expect(again.chat).toHaveLength(1);
  });

  it("reads the result and rating change of an ended event", () => {
    const start = matchFromWire(wireMatch(), 0);
    const ended = applyEvent(
      start,
      event(2, "ended", {
        status: "finished",
        result: "1-0",
        reason: "checkmate",
        ratings: { white: { after: 1216, delta: 16 }, black: { after: 1214, delta: -16 } },
      }),
      false,
      1,
    );
    expect(ended.status).toBe("finished");
    expect(ended.reason).toBe("checkmate");
    expect(ended.ratingChange).toEqual({ white: 16, black: -16 });
    expect(ended.ratingAfter).toEqual({ white: 1216, black: 1214 });
    expect(ended.clock.running).toBe(false);
  });

  it("keeps chat across a snapshot of the same match only", () => {
    const start = matchFromWire(wireMatch(), 0);
    const chatted = applyEvent(
      start,
      event(2, "chat", { by: "white", phrase: "thanks" }),
      false,
      1,
    );
    expect(matchFromWire(wireMatch({ seq: 3 }), 2, chatted).chat).toHaveLength(1);
    expect(matchFromWire(wireMatch({ id: "other" }), 2, chatted).chat).toHaveLength(0);
  });

  it("tracks draw and rematch offers", () => {
    const start = matchFromWire(wireMatch(), 0);
    const offered = applyEvent(start, event(2, "draw_offered", { by: "black" }), false, 1);
    expect(offered.drawOfferBy).toBe("black");
    expect(applyEvent(offered, event(3, "draw_declined", {}), false, 1).drawOfferBy).toBeNull();
    const rematch = applyEvent(start, event(2, "rematch_accepted", { matchId: "m2" }), false, 1);
    expect(rematch.rematch.matchId).toBe("m2");
  });
});
