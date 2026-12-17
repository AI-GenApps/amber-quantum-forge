import { describe, expect, it } from "vitest";
import { UNTIMED_INACTIVITY_MS } from "./contracts";
import { ChessError } from "./errors";
import { harness } from "./test-helpers";

const REAL_FLAG_GAME = [
  "h2h4",
  "d7d6",
  "c2c3",
  "c8h3",
  "h1h3",
  "a7a6",
  "h3h1",
  "g8f6",
  "g2g3",
  "c7c5",
  "g3g4",
  "h8g8",
  "d2d3",
  "f6g4",
  "d1c2",
  "d8a5",
  "b2b4",
  "h7h6",
  "b4a5",
  "g4f2",
  "e1f2",
  "d6d5",
  "c1h6",
  "g7h6",
  "a2a3",
  "g8g1",
  "f2g1",
  "c5c4",
  "d3c4",
  "d5d4",
  "c3d4",
  "a8a7",
  "e2e4",
  "e7e5",
  "d4e5",
  "f8a3",
  "a1a3",
  "e8d7",
  "c2g2",
  "f7f5",
  "e4f5",
  "a7a8",
  "g2e2",
  "d7c8",
  "e2h2",
  "h6h5",
  "h2e2",
  "c8c7",
  "a3e3",
  "c7c8",
  "e2h5",
  "b7b5",
  "c4b5",
  "c8b7",
  "b5a6",
  "b8a6",
  "f1d3",
  "a8g8",
  "h5g6",
  "g8g6",
  "f5g6",
  "b7c7",
  "d3a6",
  "c7b8",
];

const TEN_SECONDS = { baseSeconds: 10, incrementSeconds: 0 };
const BLITZ_3_2 = { baseSeconds: 180, incrementSeconds: 2 };

/** Two plies played so the clock runs from here on (white to move). */
async function runningMatch(h: ReturnType<typeof harness>, control = TEN_SECONDS) {
  const start = await h.startMatch("alice", "bob", control);
  return h.playAll(start, ["e2e4", "e7e5"]);
}

describe("clocks", () => {
  it("the clock is stopped until both sides moved", async () => {
    const h = harness();
    const start = await h.startMatch("alice", "bob", TEN_SECONDS);
    expect(start.clock.running).toBe(false);
    const first = await h.play(start, "e2e4", 5_000);
    expect(first.clock.whiteMs).toBe(10_000); // 5 s of thinking before the first move is free
    expect(first.clock.running).toBe(false);
    const second = await h.play(first, "e7e5", 5_000);
    expect(second.clock.blackMs).toBe(10_000);
    expect(second.clock.running).toBe(true);
  });

  it("increment math is exact: remaining = before - elapsed + increment", async () => {
    const h = harness();
    const start = await h.startMatch("alice", "bob", BLITZ_3_2);
    // plies 1-2: free clock, +2 s each (increment is added after every move).
    const afterTwo = await h.playAll(start, ["e2e4", "e7e5"]);
    expect(afterTwo.clock.whiteMs).toBe(182_000);
    expect(afterTwo.clock.blackMs).toBe(182_000);
    const w = await h.play(afterTwo, "g1f3", 4_321);
    expect(w.clock.whiteMs).toBe(182_000 - 4_321 + 2_000);
    expect(w.clock.blackMs).toBe(182_000); // the idle side is untouched
    const b = await h.play(w, "b8c6", 10_000);
    expect(b.clock.blackMs).toBe(182_000 - 10_000 + 2_000);
    const w2 = await h.play(b, "f1b5", 0);
    expect(w2.clock.whiteMs).toBe(182_000 - 4_321 + 2_000 + 2_000);
  });

  it("flags at exactly zero: one millisecond earlier the move is still accepted", async () => {
    const h = harness();
    const m = await runningMatch(h);
    const ok = await h.play(m, "g1f3", 9_999);
    expect(ok.status).toBe("active");
    expect(ok.clock.whiteMs).toBe(1);
  });

  it("a read at exactly the deadline flags the mover (lazy timeout) and records a result", async () => {
    const h = harness();
    const m = await runningMatch(h);
    h.clock.now += 9_999;
    expect((await h.service.getMatch("bob", m.id)).status).toBe("active");
    h.clock.now += 1; // exactly 10 000 ms after the turn started
    const flagged = await h.service.getMatch("bob", m.id);
    expect(flagged.status).toBe("finished");
    expect(flagged.result).toBe("0-1");
    expect(flagged.reason).toBe("timeout");
    expect(flagged.clock.whiteMs).toBe(0);
    const events = await h.service.getEvents("bob", m.id, 0);
    expect(events[events.length - 1]?.type).toBe("ended");
  });

  it("a move submitted at the deadline is refused and the timeout persists", async () => {
    const h = harness();
    const m = await runningMatch(h);
    h.clock.now += 10_000;
    const error = await h.service
      .submitMove("alice", m.id, {
        clientMoveId: "late-move-1",
        uci: "g1f3",
        expectedSeq: m.seq,
        thinkMs: undefined,
      })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ChessError);
    expect((error as ChessError).code).toBe("chess_match_not_active");
    const state = await h.service.getMatch("alice", m.id);
    expect(state.status).toBe("finished");
    expect(state.reason).toBe("timeout");
    expect(state.moves).toEqual(["e2e4", "e7e5"]);
  });

  it("lag compensation credits at most 300 ms per move", async () => {
    const h = harness();
    const m = await runningMatch(h);
    // 10 200 ms on the server, but the client measured 9 700: credit min(500, 300) = 300 -> 9 900 charged.
    const saved = await h.play(m, "g1f3", 10_200, 9_700);
    expect(saved.status).toBe("active");
    expect(saved.clock.whiteMs).toBe(100);
  });

  it("without enough credit the late move still flags", async () => {
    const h = harness();
    const m = await runningMatch(h);
    // 10 400 ms, client says 0 ms: credit capped at 300 -> 10 100 charged -> flagged.
    h.clock.now += 10_400;
    const error = await h.service
      .submitMove("alice", m.id, {
        clientMoveId: "late-move-2",
        uci: "g1f3",
        expectedSeq: m.seq,
        thinkMs: 0,
      } as never)
      .catch((e: unknown) => e);
    expect((error as ChessError).code).toBe("chess_match_not_active");
    expect((await h.service.getMatch("alice", m.id)).reason).toBe("timeout");
  });

  it("flagging against a side without mating material is a draw (FIDE 6.9)", async () => {
    const h = harness();
    const start = await h.startMatch("alice", "bob", { baseSeconds: 600, incrementSeconds: 0 });
    // Real 62-ply game after which white (to move) has a full army and black a bare king.
    const m = await h.playAll(start, REAL_FLAG_GAME);
    expect(m.status).toBe("active");
    expect(m.turn).toBe("white");
    h.clock.now += 600_000;
    const done = await h.service.getMatch("bob", m.id);
    expect(done.status).toBe("finished");
    expect(done.result).toBe("1/2-1/2");
    expect(done.reason).toBe("timeout_vs_insufficient");
  });

  it("an untimed game has no clock: it stays active until the 72 h inactivity rule", async () => {
    const h = harness();
    const m = await runningMatch(h, { baseSeconds: 0, incrementSeconds: 0 });
    h.clock.now += UNTIMED_INACTIVITY_MS - 1;
    expect((await h.service.getMatch("alice", m.id)).status).toBe("active");
  });

  it("an unplayed match is aborted (unrated) after the 60 s first-move window", async () => {
    const h = harness();
    const start = await h.startMatch("alice", "bob", TEN_SECONDS, true);
    h.clock.now += 59_999;
    expect((await h.service.getMatch("alice", start.id)).status).toBe("active");
    h.clock.now += 1;
    const gone = await h.service.getMatch("alice", start.id);
    expect(gone.status).toBe("aborted");
    expect(gone.reason).toBe("first_move_timeout");
    expect(gone.ratingChange).toBeNull();
  });

  it("claim-timeout refuses while time remains and reports a flagged match", async () => {
    const h = harness();
    const m = await runningMatch(h);
    await expect(h.service.claimTimeout("bob", m.id)).rejects.toMatchObject({
      code: "chess_timeout_not_reached",
    });
    h.clock.now += 10_000;
    const claimed = await h.service.claimTimeout("bob", m.id);
    expect(claimed.reason).toBe("timeout");
  });

  it("the cron sweep flags matches nobody reads and publishes the ended event", async () => {
    const h = harness();
    const m = await runningMatch(h);
    h.clock.now += 10_000;
    const result = await h.service.sweep();
    expect(result.timedOut).toBe(1);
    expect(h.published.filter((e) => e.matchId === m.id && e.type === "ended")).toHaveLength(1);
    expect((await h.service.sweep()).timedOut).toBe(0);
  });
});
