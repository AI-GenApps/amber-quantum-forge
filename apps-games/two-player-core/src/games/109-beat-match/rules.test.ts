import { describe, expect, it } from "vitest";
import { fresh, makeRng, send, small, tap, wait, waitTo } from "./helpers.testkit";
import { core } from "./index";
import {
  addPoints,
  GOOD_TICKS,
  judgeTap,
  LOCK_TICKS,
  NEAR_TICKS,
  PERFECT_TICKS,
  targetNote,
} from "./judge";

const NOTE0 = 200;

describe("109 beat match: judging", () => {
  it("uses 70 ms, 140 ms and 300 ms windows (4, 8 and 18 steps) and a 0.15 s lock", () => {
    expect([PERFECT_TICKS, GOOD_TICKS, NEAR_TICKS, LOCK_TICKS]).toEqual([4, 8, 18, 9]);
    expect(judgeTap(0)).toBe("perfect");
    expect(judgeTap(-4)).toBe("perfect");
    expect(judgeTap(4)).toBe("perfect");
    expect(judgeTap(5)).toBe("good");
    expect(judgeTap(-8)).toBe("good");
    expect(judgeTap(-9)).toBe("early");
    expect(judgeTap(-18)).toBe("early");
    expect(judgeTap(9)).toBe("late");
  });

  it("scores +2, +1, -1 and never goes below 0", () => {
    expect(addPoints(0, "perfect")).toBe(2);
    expect(addPoints(3, "good")).toBe(4);
    expect(addPoints(3, "miss")).toBe(2);
    expect(addPoints(3, "wrong")).toBe(2);
    expect(addPoints(3, "early")).toBe(2);
    expect(addPoints(3, "late")).toBe(3);
    expect(addPoints(0, "miss")).toBe(0);
  });

  it("finds the closest unjudged note in the tapped lane within 300 ms", () => {
    const state = small();
    const find = (lane: 0 | 1, tick: number) =>
      targetNote(state.chart, state.seats.p1.judged, lane, tick)?.id ?? null;
    expect(find(0, NOTE0)).toBe(0);
    expect(find(0, NOTE0 - NEAR_TICKS)).toBe(0);
    expect(find(0, NOTE0 - NEAR_TICKS - 1)).toBeNull();
    expect(find(1, NOTE0)).toBeNull();
    expect(find(1, 400 + NEAR_TICKS + 1)).toBeNull();
    const judged = ["miss", null] as const;
    expect(targetNote(state.chart, judged, 0, NOTE0 + 12)?.id).toBe(0);
    expect(targetNote(state.chart, judged, 0, NOTE0 - 5)).toBeNull();
    expect(targetNote(state.chart, ["good", null], 0, NOTE0)).toBeNull();
  });
});

describe("109 beat match: taps", () => {
  it("gives a Perfect +2 on time and a Good +1 a little off", () => {
    const base = waitTo(small(), NOTE0);
    const perfect = tap(base, "p1", 0);
    expect(perfect.seats.p1.points).toBe(2);
    expect(perfect.seats.p1.judged[0]).toBe("perfect");
    expect(perfect.seats.p1.streak).toBe(1);
    expect(perfect.seats.p1.flash[0]).toEqual({ judgement: "perfect", tick: NOTE0 });
    const good = tap(waitTo(small(), NOTE0 + 7), "p1", 0);
    expect(good.seats.p1.points).toBe(1);
    expect(good.seats.p1.judged[0]).toBe("good");
    expect(good.seats.p1.streak).toBe(0);
    expect(tap(waitTo(small(), 400 - 3), "p2", 1).seats.p2.points).toBe(2);
  });

  it("counts an early tap, 140 to 300 ms ahead, as a miss that consumes the note", () => {
    const base = waitTo(small(), NOTE0 - 12);
    const early = tap(base, "p1", 0);
    expect(early.seats.p1.judged[0]).toBe("early");
    expect(early.seats.p1.points).toBe(0);
    const richer = tap(waitTo(small(), NOTE0), "p1", 0);
    const after = tap(waitTo({ ...richer }, NOTE0 + 1), "p1", 0);
    // The note is gone, so a second tap right after is a wrong tap.
    expect(after.seats.p1.flash[0]?.judgement).toBe("wrong");
  });

  it("lets a note go as a miss after 140 ms and a late tap on it costs nothing more", () => {
    let state = small();
    state = tap(waitTo(state, NOTE0), "p1", 0);
    state = tap(waitTo(state, 400), "p1", 1);
    expect(state.seats.p1.points).toBe(4);
    const idle = waitTo(small(), NOTE0 + GOOD_TICKS + 1);
    expect(idle.seats.p1.judged[0]).toBe("miss");
    expect(idle.seats.p1.flash[0]?.judgement).toBe("miss");
    const missed = waitTo(small(), NOTE0 + 12);
    const scored = {
      ...missed,
      seats: { ...missed.seats, p1: { ...missed.seats.p1, points: 5 } },
    };
    expect(scored.seats.p1.judged[0]).toBe("miss");
    const late = tap(scored, "p1", 0);
    expect(late.seats.p1.judged[0]).toBe("late");
    expect(late.seats.p1.points).toBe(5);
    expect(late.seats.p1.flash[0]?.judgement).toBe("late");
    // After the 300 ms limit the pad is no longer tied to that note.
    expect(waitTo(small(), NOTE0 + NEAR_TICKS + 1).seats.p1.judged[0]).toBe("miss");
  });

  it("takes a point for a miss but never goes below 0", () => {
    const state = waitTo(small(), NOTE0 + GOOD_TICKS + 1);
    expect(state.seats.p1.points).toBe(0);
    const scored = {
      ...small(),
      seats: { ...small().seats, p1: { ...small().seats.p1, points: 3, streak: 4 } },
    };
    const next = waitTo(scored, NOTE0 + GOOD_TICKS + 1);
    expect(next.seats.p1.points).toBe(2);
    expect(next.seats.p1.streak).toBe(0);
  });

  it("takes a point for a wrong tap and locks that pad for 0.15 s", () => {
    const scored = {
      ...small(),
      seats: { ...small().seats, p1: { ...small().seats.p1, points: 4 } },
    };
    const wrong = tap(waitTo(scored, 100), "p1", 1);
    expect(wrong.seats.p1.points).toBe(3);
    expect(wrong.seats.p1.lockUntil).toEqual([0, 100 + LOCK_TICKS]);
    expect(core.view(wrong, "p1").lanes[1].lockedFor).toBe(LOCK_TICKS);
    expect(core.isLegal(wrong, "p1", { type: "tap", lane: 1 })).toBe(false);
    expect(core.isLegal(wrong, "p1", { type: "tap", lane: 0 })).toBe(true);
    expect(() => tap(wrong, "p1", 1)).toThrow(/cannot tap/);
    const open = waitTo(wrong, 100 + LOCK_TICKS);
    expect(core.isLegal(open, "p1", { type: "tap", lane: 1 })).toBe(true);
    const left = tap(waitTo(scored, 100), "p1", 0);
    expect(left.seats.p1.lockUntil).toEqual([100 + LOCK_TICKS, 0]);
  });

  it("keeps the two seats' scores apart", () => {
    const state = tap(waitTo(small(), NOTE0), "p2", 0);
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 2 });
    expect(state.seats.p1.judged[0]).toBeNull();
  });
});

describe("109 beat match: illegal input", () => {
  it("rejects bad lanes, other actions, unknown seats and taps after the song", () => {
    const state = fresh();
    expect(core.isLegal(state, "p1", { type: "tap", lane: 2 as 0 })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "hit" } as never)).toBe(false);
    expect(core.isLegal(state, "p3" as never, { type: "tap", lane: 0 })).toBe(false);
    expect(core.isLegal(state, "p1", undefined as never)).toBe(false);
    expect(() => send(state, "p1", { type: "tap", lane: 5 as 0 })).toThrow(/cannot tap/);
    const over = { ...state, result: "p1" as const };
    expect(core.isLegal(over, "p1", { type: "tap", lane: 0 })).toBe(false);
    expect(core.actor(over)).toBeNull();
    expect(core.actor(state)).toBe("both");
  });

  it("does not change the state it is given", () => {
    const state = waitTo(small(), NOTE0);
    const copy = JSON.stringify(state);
    tap(state, "p1", 0);
    wait(state, 5);
    expect(JSON.stringify(state)).toBe(copy);
  });
});

describe("109 beat match: the song", () => {
  const played = (a: number, b: number) => {
    const state = small();
    const make = (points: number) => ({ ...state.seats.p1, points });
    return waitTo({ ...state, seats: { p1: make(a), p2: make(b) } }, state.endTick);
  };

  it("has no early finish and decides at the end of the song", () => {
    const state = small();
    expect(core.outcome(waitTo(state, state.endTick - 1))).toBeNull();
    expect(core.outcome(waitTo(state, state.endTick))).not.toBeNull();
  });

  it("gives the win to the seat with more points", () => {
    expect(core.outcome(played(6, 2))).toEqual({ winner: "p1" });
    expect(core.outcome(played(2, 7))).toEqual({ winner: "p2" });
  });

  it("calls equal points a draw", () => {
    expect(core.outcome(played(3, 3))).toEqual({ winner: "draw" });
    expect(core.outcome(played(0, 0))).toEqual({ winner: "draw" });
  });

  it("stops moving once decided", () => {
    const done = played(1, 0);
    expect(wait(done, 10)).toBe(done);
  });

  it("scores through a whole song played by taps on time", () => {
    let state = fresh(3);
    for (const note of state.chart) {
      state = tap(waitTo(state, note.at), "p1", note.lane);
    }
    state = waitTo(state, state.endTick);
    expect(state.seats.p1.points).toBe(2 * state.chart.length);
    expect(state.seats.p2.points).toBe(0);
    expect(core.outcome(state)).toEqual({ winner: "p1" });
  });
});

describe("109 beat match: view", () => {
  it("shows only notes scrolling in, with the time to hit, and both seats' points", () => {
    const state = fresh(2);
    const first = state.chart[0];
    expect(core.view(state, "p1").notes).toEqual([]);
    const near = waitTo(state, (first?.at ?? 0) - 96);
    const seen = core.view(near, "p1").notes;
    expect(seen[0]).toEqual({ id: 0, lane: first?.lane, at: first?.at, eta: 96 });
    const later = wait(near, 10);
    expect(core.view(later, "p1").notes[0]?.eta).toBe(86);
    expect(core.view(later, "p1").points).toEqual({ p1: 0, p2: 0 });
    expect(core.view(later, "p2").you).toBe("p2");
  });

  it("drops a note from the view once it is judged", () => {
    const state = small();
    const on = tap(waitTo(state, NOTE0), "p1", 0);
    expect(core.view(on, "p1").notes.some((n) => n.id === 0)).toBe(false);
    expect(core.view(on, "p2").notes.some((n) => n.id === 0)).toBe(true);
    expect(core.view(on, "p1").streak).toBe(1);
  });
});

describe("109 beat match: determinism", () => {
  it("plays the same song from the same seed and inputs", () => {
    const play = () => {
      let state = core.init({
        seed: 4,
        options: {},
        rng: makeRng(4),
        firstSeat: "p1",
        mode: "friend",
        level: null,
      });
      for (let t = 0; t < 700; t += 1) {
        if (t % 23 === 0) state = tap(state, "p1", (t % 2) as 0 | 1);
        state = wait(state, 1);
      }
      return state;
    };
    expect(play()).toEqual(play());
  });
});
