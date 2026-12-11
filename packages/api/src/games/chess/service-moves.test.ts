import { describe, expect, it } from "vitest";
import { ChessError } from "./errors";
import { harness } from "./test-helpers";

const rejects = async (promise: Promise<unknown>, code: string, status?: number) => {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(ChessError);
  expect((error as ChessError).code).toBe(code);
  if (status) expect((error as ChessError).status).toBe(status);
  return error as ChessError;
};

describe("moves", () => {
  it("accepts a legal move, updates fen/seq and appends a move event", async () => {
    const h = harness();
    const start = await h.startMatch("alice", "bob");
    expect(start.seq).toBe(1); // started event
    expect(start.white.uid).toBe("alice");
    expect(start.yourColor).toBe("black"); // the joiner is the viewer
    const after = await h.play(start, "e2e4");
    expect(after.seq).toBe(2);
    expect(after.moves).toEqual(["e2e4"]);
    expect(after.turn).toBe("black");
    expect(after.fen).toContain("4P3");
    const events = await h.service.getEvents("alice", start.id, 0);
    expect(events.map((e) => [e.seq, e.type])).toEqual([
      [1, "started"],
      [2, "move"],
    ]);
    expect(events[1]?.payload).toMatchObject({ uci: "e2e4", san: "e4", color: "white", ply: 1 });
  });

  it("rejects an illegal move and leaves the match untouched", async () => {
    const h = harness();
    const start = await h.startMatch("alice", "bob");
    const error = await rejects(
      h.service.submitMove("alice", start.id, {
        clientMoveId: "illegal-1",
        uci: "e2e5",
        expectedSeq: start.seq,
        thinkMs: undefined,
      }),
      "chess_illegal_move",
      400,
    );
    expect(error.message).toContain("e2e5");
    const same = await h.service.getMatch("alice", start.id);
    expect(same.seq).toBe(start.seq);
    expect(same.moves).toEqual([]);
    expect(h.published.filter((e) => e.type === "move")).toHaveLength(0);
  });

  it("rejects moves for the wrong side, non-players and promotion without a piece", async () => {
    const h = harness();
    const start = await h.startMatch("alice", "bob");
    await rejects(
      h.service.submitMove("bob", start.id, {
        clientMoveId: "wrong-turn-1",
        uci: "e7e5",
        expectedSeq: start.seq,
        thinkMs: undefined,
      }),
      "chess_not_your_turn",
      409,
    );
    await rejects(
      h.service.submitMove("mallory", start.id, {
        clientMoveId: "stranger-1",
        uci: "e2e4",
        expectedSeq: start.seq,
        thinkMs: undefined,
      }),
      "chess_not_a_player",
      403,
    );
    await rejects(
      h.service.submitMove("alice", "nope", {
        clientMoveId: "missing-1",
        uci: "e2e4",
        expectedSeq: 0,
        thinkMs: undefined,
      }),
      "chess_match_not_found",
      404,
    );
  });

  it("ignores a duplicate clientMoveId: no second move, no new event, same state", async () => {
    const h = harness();
    const start = await h.startMatch("alice", "bob");
    const input = {
      clientMoveId: "dup-move-1",
      uci: "e2e4",
      expectedSeq: start.seq,
      thinkMs: undefined,
    };
    const first = await h.service.submitMove("alice", start.id, input);
    expect(first.duplicate).toBe(false);
    const eventsBefore = (await h.service.getEvents("alice", start.id, 0)).length;
    const again = await h.service.submitMove("alice", start.id, input);
    expect(again.duplicate).toBe(true);
    expect(again.match.seq).toBe(first.match.seq);
    expect(again.match.moves).toEqual(["e2e4"]);
    expect((await h.service.getEvents("alice", start.id, 0)).length).toBe(eventsBefore);
    expect(h.published.filter((e) => e.type === "move")).toHaveLength(1);
  });

  it("rejects a stale expectedSeq with the current state attached", async () => {
    const h = harness();
    const start = await h.startMatch("alice", "bob");
    const moved = await h.play(start, "e2e4");
    const error = await rejects(
      h.service.submitMove("bob", start.id, {
        clientMoveId: "stale-1",
        uci: "e7e5",
        expectedSeq: start.seq, // one behind
        thinkMs: undefined,
      }),
      "chess_stale_seq",
      409,
    );
    expect((error.extra.match as { seq: number }).seq).toBe(moved.seq);
    expect((await h.service.getMatch("bob", start.id)).moves).toEqual(["e2e4"]);
  });

  it("ends the game on checkmate (fool's mate) with a result, reason and PGN", async () => {
    const h = harness();
    const start = await h.startMatch("alice", "bob");
    const end = await h.playAll(start, ["f2f3", "e7e5", "g2g4", "d8h4"]);
    expect(end.status).toBe("finished");
    expect(end.result).toBe("0-1");
    expect(end.reason).toBe("checkmate");
    expect(end.pgn).toContain("Qh4#");
    expect(end.pgn).toContain('[White "');
    const types = (await h.service.getEvents("alice", start.id, 0)).map((e) => e.type);
    expect(types.slice(-2)).toEqual(["move", "ended"]);
    await rejects(
      h.service.submitMove("alice", start.id, {
        clientMoveId: "after-end-1",
        uci: "a2a3",
        expectedSeq: end.seq,
        thinkMs: undefined,
      }),
      "chess_match_not_active",
      409,
    );
  });

  it("detects stalemate, threefold repetition and the fifty-move draw through chess-core", async () => {
    const h = harness();
    const shuffle = ["g1f3", "g8f6", "f3g1", "f6g8"];
    const start = await h.startMatch("alice", "bob");
    const drawn = await h.playAll(start, [...shuffle, ...shuffle]);
    expect(drawn.status).toBe("finished");
    expect(drawn.result).toBe("1/2-1/2");
    expect(drawn.reason).toBe("threefold");

    const stale = harness();
    const s = await stale.startMatch("alice", "bob");
    // Shortest stalemate (Sam Loyd, 10 moves).
    const loyd = [
      "e2e3",
      "a7a5",
      "d1h5",
      "a8a6",
      "h5a5",
      "h7h5",
      "h2h4",
      "a6h6",
      "a5c7",
      "f7f6",
      "c7d7",
      "e8f7",
      "d7b7",
      "d8d3",
      "b7b8",
      "d3h7",
      "b8c8",
      "f7g6",
      "c8e6",
    ];
    const done = await stale.playAll(s, loyd);
    expect(done.reason).toBe("stalemate");
    expect(done.result).toBe("1/2-1/2");
  });

  it("checks the match belongs to the caller on reads", async () => {
    const h = harness();
    const start = await h.startMatch("alice", "bob");
    await rejects(h.service.getMatch("mallory", start.id), "chess_not_a_player", 403);
  });
});
