import { describe, expect, it } from "vitest";
import { QUEEN_ID, STRIKE_CAP } from "./constants";
import { afterBeat, downed, idsOf, judged, startState } from "./fixtures";
import { downCount, finishStrike, nextSeat } from "./strike";
import type { CarromState } from "./types";

const base = startState();
const mine = idsOf(base, "p1");
const theirs = idsOf(base, "p2");

/** The position with seat 1's pucks `n` of them already down (and nothing else). */
const withDown = (n: number, extra: readonly number[] = []): CarromState =>
  downed(base, [...mine.slice(0, n), ...extra]);

describe("86 Carrom turn keeping", () => {
  it("keeps the turn for a puck of its own", () => {
    const next = judged(base, [mine[0] as number]);
    expect(next.stage).toBe("beat");
    expect(next.last).toMatchObject({ seat: "p1", own: 1, rival: 0, foul: false, keeps: true });
    expect(afterBeat(next)).toMatchObject({ turn: "p1", stage: "slide" });
  });

  it("passes the turn when nothing falls", () => {
    const next = judged(base, []);
    expect(next.last).toMatchObject({ own: 0, rival: 0, keeps: false });
    expect(afterBeat(next).turn).toBe("p2");
  });

  it("leaves a rival puck down, counts it for the rival and passes the turn", () => {
    const next = judged(base, [theirs[0] as number]);
    expect(next.last).toMatchObject({ own: 0, rival: 1, keeps: false });
    expect(downCount(next.pieces, "p2")).toBe(1);
    expect(afterBeat(next).turn).toBe("p2");
  });

  it("keeps the turn for its own puck even when a rival puck fell too", () => {
    const next = judged(base, [mine[0] as number, theirs[0] as number]);
    expect(next.last).toMatchObject({ own: 1, rival: 1, keeps: true });
  });

  it("counts the strike and sets the striker back on the baseline for the next turn", () => {
    const next = afterBeat(judged(base, []));
    expect(next.strikes).toEqual({ p1: 1, p2: 0 });
    expect(next.striker).toMatchObject({ x: 50, y: 16, vx: 0, vy: 0 });
  });
});

describe("86 Carrom fouls", () => {
  it("returns an earlier puck of its own to the centre when the striker is potted", () => {
    const state = withDown(2);
    const next = judged(state, [], true);
    expect(next.last).toMatchObject({ foul: true, keeps: false, skipped: false });
    const back = next.pieces[mine[1] as number];
    expect(back?.down).toBe(false);
    expect(downCount(next.pieces, "p1")).toBe(1);
    expect(afterBeat(next).turn).toBe("p2");
  });

  it("costs nothing extra when no puck of its own is down", () => {
    const next = judged(base, [], true);
    expect(next.last?.foul).toBe(true);
    expect(downCount(next.pieces, "p1")).toBe(0);
  });

  it("lets a puck potted on the same strike stay down", () => {
    const state = withDown(1);
    const next = judged(state, [mine[1] as number], true);
    expect(downCount(next.pieces, "p1")).toBe(1 + 1 - 1);
    expect(next.pieces[mine[1] as number]?.down).toBe(true);
    expect(next.pieces[mine[0] as number]?.down).toBe(false);
    expect(next.last?.keeps).toBe(false);
  });

  it("puts a queen potted on a foul strike back", () => {
    const next = judged(withDown(1), [QUEEN_ID], true);
    expect(next.queen).toEqual({ status: "board", by: null });
    expect(next.pieces[QUEEN_ID]?.down).toBe(false);
    expect(next.last?.queen).toBe("returned");
  });

  it("puts a pending queen back when the cover strike is a foul", () => {
    const pending = { ...withDown(1), queen: { status: "pending" as const, by: "p1" as const } };
    const next = judged(
      {
        ...pending,
        pieces: pending.pieces.map((p) => (p.id === QUEEN_ID ? { ...p, down: true } : p)),
      },
      [],
      true,
    );
    expect(next.queen.status).toBe("board");
    expect(next.pieces[QUEEN_ID]?.down).toBe(false);
  });

  it("treats a turn with no strike as a foul", () => {
    const next = finishStrike({ ...withDown(1), stage: "aim", potted: [] }, true);
    expect(next.last).toMatchObject({ foul: true, skipped: true });
    expect(downCount(next.pieces, "p1")).toBe(0);
  });
});

describe("86 Carrom the queen", () => {
  it("sends the queen back when no puck of the seat is down", () => {
    const next = judged(base, [QUEEN_ID]);
    expect(next.queen.status).toBe("board");
    expect(next.pieces[QUEEN_ID]?.down).toBe(false);
    expect(next.last).toMatchObject({ queen: "returned", keeps: false });
  });

  it("puts her back in the middle, or beside it when the middle is taken", () => {
    const next = judged(base, [QUEEN_ID]);
    const queen = next.pieces[QUEEN_ID];
    expect(Math.hypot((queen?.x ?? 0) - 50, (queen?.y ?? 0) - 50)).toBeLessThan(20);
  });

  it("covers her at once with a puck of its own potted on the same strike", () => {
    const next = judged(base, [QUEEN_ID, mine[0] as number]);
    expect(next.queen).toEqual({ status: "covered", by: "p1" });
    expect(next.last).toMatchObject({ queen: "covered", own: 1, keeps: true });
  });

  it("holds her pending after a legal pot and keeps the turn for the cover", () => {
    const next = judged(withDown(1), [QUEEN_ID]);
    expect(next.queen).toEqual({ status: "pending", by: "p1" });
    expect(next.last).toMatchObject({ queen: "potted", keeps: true });
    expect(afterBeat(next).turn).toBe("p1");
  });

  it("counts a puck the rival potted as one of its own that is already down", () => {
    const state = downed(base, [mine[0] as number]);
    expect(judged(state, [QUEEN_ID]).queen.status).toBe("pending");
  });

  it("covers a pending queen with the next own puck", () => {
    const pending = afterBeat(judged(withDown(1), [QUEEN_ID]));
    const next = judged(pending, [mine[1] as number]);
    expect(next.queen).toEqual({ status: "covered", by: "p1" });
    expect(next.last).toMatchObject({ queen: "covered", keeps: true });
  });

  it("sends a pending queen back when the cover strike pots nothing of its own", () => {
    const pending = afterBeat(judged(withDown(1), [QUEEN_ID]));
    const next = judged(pending, []);
    expect(next.queen.status).toBe("board");
    expect(next.pieces[QUEEN_ID]?.down).toBe(false);
    expect(next.last).toMatchObject({ queen: "returned", keeps: false });
  });

  it("does not let a rival puck cover her", () => {
    const pending = afterBeat(judged(withDown(1), [QUEEN_ID]));
    const next = judged(pending, [theirs[0] as number]);
    expect(next.queen.status).toBe("board");
  });

  it("covers her at once when the seat has no puck left to cover with", () => {
    const state = downed(base, mine);
    const next = judged(
      { ...state, pieces: state.pieces.map((p) => (p.id === mine[8] ? { ...p, down: false } : p)) },
      [QUEEN_ID],
    );
    expect(next.queen.status).toBe("pending");
    const lone = judged(downed(base, mine), [QUEEN_ID]);
    expect(lone.queen).toEqual({ status: "covered", by: "p1" });
    expect(lone.winner).toBe("p1");
  });
});

describe("86 Carrom the last puck", () => {
  const allButOne = withDown(8);

  it("sends the last puck back while the queen is still on the board", () => {
    const next = judged(allButOne, [mine[8] as number]);
    expect(next.pieces[mine[8] as number]?.down).toBe(false);
    expect(downCount(next.pieces, "p1")).toBe(8);
    expect(next.last).toMatchObject({ own: 0, keeps: false });
    expect(next.winner).toBeNull();
  });

  it("sends the queen back too when she was potted on the same strike", () => {
    const next = judged(allButOne, [QUEEN_ID, mine[8] as number]);
    expect(next.pieces[QUEEN_ID]?.down).toBe(false);
    expect(next.pieces[mine[8] as number]?.down).toBe(false);
    expect(next.queen.status).toBe("board");
    expect(next.last?.queen).toBe("returned");
  });

  it("lets the last puck cover a queen that was potted on an earlier strike", () => {
    const pending = {
      ...allButOne,
      queen: { status: "pending" as const, by: "p1" as const },
      pieces: allButOne.pieces.map((p) => (p.id === QUEEN_ID ? { ...p, down: true } : p)),
    };
    const next = judged(pending, [mine[8] as number]);
    expect(next.winner).toBe("p1");
    expect(next.queen.status).toBe("covered");
  });

  it("wins when the queen goes down with two pucks on the same strike", () => {
    const state = withDown(7);
    const next = judged(state, [QUEEN_ID, mine[7] as number, mine[8] as number]);
    expect(next.winner).toBe("p1");
  });

  it("keeps a second puck of the same strike when only the last goes back", () => {
    const state = withDown(7);
    const next = judged(state, [mine[7] as number, mine[8] as number]);
    expect(next.last).toMatchObject({ own: 1, keeps: true });
    expect(downCount(next.pieces, "p1")).toBe(8);
  });

  it("wins with the last puck once the queen was covered before", () => {
    const covered = { ...allButOne, queen: { status: "covered" as const, by: "p1" as const } };
    const next = judged(
      {
        ...covered,
        pieces: covered.pieces.map((p) => (p.id === QUEEN_ID ? { ...p, down: true } : p)),
      },
      [mine[8] as number],
    );
    expect(next.stage).toBe("over");
    expect(next.winner).toBe("p1");
  });
});

describe("86 Carrom winning", () => {
  it("goes to the rival when the striker pots the rival's last puck and the queen was covered", () => {
    const covered = {
      ...downed(base, theirs.slice(0, 8)),
      queen: { status: "covered" as const, by: "p2" as const },
    };
    const next = judged(covered, [theirs[8] as number]);
    expect(next.winner).toBe("p2");
    expect(next.stage).toBe("over");
  });

  it("goes to the striking seat when both are done at once", () => {
    const both = {
      ...downed(base, [...mine.slice(0, 8), ...theirs]),
      queen: { status: "covered" as const, by: "p2" as const },
    };
    const next = judged({ ...both, queen: { status: "pending", by: "p1" } }, [mine[8] as number]);
    expect(next.winner).toBe("p1");
  });

  it("is a win after the beat's result is read from outcome", () => {
    const state = withDown(8);
    const pending = {
      ...state,
      queen: { status: "pending" as const, by: "p1" as const },
      pieces: state.pieces.map((p) => (p.id === QUEEN_ID ? { ...p, down: true } : p)),
    };
    const over = judged(pending, [mine[8] as number]);
    expect(over.winner).toBe("p1");
  });
});

describe("86 Carrom the strike cap", () => {
  const nearEnd = (p1: number, p2: number): CarromState => ({
    ...base,
    strikes: { p1, p2 },
  });

  it("goes to the next seat while either has strikes left", () => {
    expect(nextSeat(nearEnd(0, 0), "p1", false)).toBe("p2");
    expect(nextSeat(nearEnd(0, 0), "p1", true)).toBe("p1");
    expect(nextSeat(nearEnd(STRIKE_CAP, 3), "p1", true)).toBe("p2");
    expect(nextSeat(nearEnd(3, STRIKE_CAP), "p1", false)).toBe("p1");
    expect(nextSeat(nearEnd(STRIKE_CAP, STRIKE_CAP), "p1", false)).toBeNull();
  });

  it("ends the round after 30 strikes each: more pucks down wins", () => {
    const state = downed(nearEnd(STRIKE_CAP, STRIKE_CAP - 1), [
      mine[0] as number,
      mine[1] as number,
      theirs[0] as number,
    ]);
    const next = { ...state, turn: "p2" as const };
    const over = finishStrike({ ...next, stage: "roll", striker: null });
    expect(over.stage).toBe("over");
    expect(over.winner).toBe("p1");
  });

  it("is a draw when the pucks down are equal", () => {
    const state = downed(nearEnd(STRIKE_CAP, STRIKE_CAP - 1), [
      mine[0] as number,
      theirs[0] as number,
    ]);
    const over = finishStrike({ ...state, turn: "p2", stage: "roll", striker: null });
    expect(over.stage).toBe("over");
    expect(over.winner).toBeNull();
    expect(over.draw).toBe(true);
  });

  it("goes to seat 2 when it has more pucks down", () => {
    const state = downed(nearEnd(STRIKE_CAP - 1, STRIKE_CAP), [
      theirs[0] as number,
      theirs[1] as number,
    ]);
    const over = finishStrike({ ...state, turn: "p1", stage: "roll", striker: null });
    expect(over.winner).toBe("p2");
  });

  it("hands the turn over after a strike that keeps it when the seat is out of strikes", () => {
    const state = nearEnd(STRIKE_CAP - 1, 5);
    const next = afterBeat(judged(state, [mine[0] as number]));
    expect(next.turn).toBe("p2");
    expect(next.stage).toBe("slide");
  });
});
