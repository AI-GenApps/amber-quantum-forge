import { describe, expect, it } from "vitest";
import {
  fresh,
  intersection,
  makeRng,
  shared,
  tap,
  tapAction,
  wait,
  win,
  wrongFor,
} from "./helpers.testkit";
import {
  core,
  DEAL_TICKS,
  LOCKOUT_TICKS,
  meta as metadata,
  POINTS_TO_WIN,
  RESULT_TICKS,
} from "./index";

describe("13 common symbol: setup", () => {
  it("opens deal 1 for both seats with no points", () => {
    const state = fresh();
    expect(core.actor(state)).toBe("both");
    expect(state.phase).toBe("open");
    expect(state.deal.index).toBe(1);
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
    expect(core.outcome(state)).toBeNull();
    expect(intersection(state)).toEqual([shared(state)]);
  });

  it("is a real-time single round, first to 10", () => {
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(POINTS_TO_WIN).toBe(10);
    expect(core.id).toBe("13-common-symbol");
    expect(core.bot).toBeDefined();
    expect(metadata).toEqual({
      id: 13,
      slug: "common-symbol",
      name: "Common Symbol",
      arch: "RT",
      minTouchPoints: 2,
      hasBot: true,
    });
  });

  it("deals the same round from the same seed", () => {
    expect(fresh(7)).toEqual(fresh(7));
    expect(fresh(7)).not.toEqual(fresh(8));
  });
});

describe("13 common symbol: tapping", () => {
  it("scores a point for the seat that taps the shared symbol, either seat", () => {
    const a = tap(fresh(), "p1", shared(fresh()));
    expect(a.scores).toEqual({ p1: 1, p2: 0 });
    expect(a.phase).toBe("result");
    expect(a.dealWinner).toBe("p1");
    const b = tap(fresh(), "p2", shared(fresh()));
    expect(b.scores).toEqual({ p1: 0, p2: 1 });
  });

  it("gives a same-step tie to the first tap accepted", () => {
    const state = tap(fresh(), "p2", shared(fresh()));
    expect(core.isLegal(state, "p1", tapAction(shared(state)))).toBe(false);
    expect(state.scores).toEqual({ p1: 0, p2: 1 });
  });

  it("locks a seat out for one second after a wrong tap, losing no point", () => {
    let state = fresh();
    state = tap(state, "p1", wrongFor(state, "p1"));
    expect(state.scores).toEqual({ p1: 0, p2: 0 });
    expect(state.phase).toBe("open");
    expect(core.isLegal(state, "p1", tapAction(shared(state)))).toBe(false);
    expect(core.view(state, "p1").locked.p1).toBe(LOCKOUT_TICKS);
    expect(core.view(state, "p1").wrongTaps.p1).toBe(1);
    expect(core.isLegal(state, "p2", tapAction(shared(state)))).toBe(true);
    state = wait(state, LOCKOUT_TICKS - 1);
    expect(core.isLegal(state, "p1", tapAction(shared(state)))).toBe(false);
    state = wait(state, 1);
    expect(core.isLegal(state, "p1", tapAction(shared(state)))).toBe(true);
    expect(tap(state, "p1", shared(state)).scores.p1).toBe(1);
  });

  it("keeps the rival free to answer while one seat is locked out", () => {
    let state = fresh();
    state = tap(state, "p1", wrongFor(state, "p1"));
    state = tap(state, "p2", shared(state));
    expect(state.scores).toEqual({ p1: 0, p2: 1 });
  });

  it("rejects taps that are not on the seat's own card or are not symbols", () => {
    const state = fresh();
    const mine = new Set(state.deal.cards.p1.map((p) => p.symbol));
    const off = Array.from({ length: 24 }, (_, i) => i).find((i) => !mine.has(i)) as number;
    expect(core.isLegal(state, "p1", tapAction(off))).toBe(false);
    for (const symbol of [-1, 24, 1.5, Number.NaN]) {
      expect(core.isLegal(state, "p1", tapAction(symbol))).toBe(false);
    }
    expect(core.isLegal(state, "p1", { type: "swipe" } as never)).toBe(false);
  });

  it("throws a descriptive error from apply on an illegal tap", () => {
    const state = fresh();
    expect(() => tap(state, "p1", -1)).toThrow(/p1 cannot tap symbol -1/);
  });

  it("takes no taps during the result beat", () => {
    const state = tap(fresh(), "p1", shared(fresh()));
    expect(core.isLegal(state, "p2", tapAction(shared(state)))).toBe(false);
    expect(core.view(state, "p2").timeLeft).toBe(0);
  });
});

describe("13 common symbol: deals follow each other", () => {
  it("opens a fresh deal 0.8 s after a point, clearing lockouts", () => {
    let state = fresh();
    const first = state.deal;
    state = tap(state, "p1", wrongFor(state, "p1"));
    state = tap(state, "p2", shared(state));
    state = wait(state, RESULT_TICKS - 1);
    expect(state.phase).toBe("result");
    state = wait(state, 1);
    expect(state.phase).toBe("open");
    expect(state.deal.index).toBe(2);
    expect(state.deal).not.toEqual(first);
    expect(core.view(state, "p1").locked).toEqual({ p1: 0, p2: 0 });
    expect(core.view(state, "p1").wrongTaps).toEqual({ p1: 0, p2: 0 });
    expect(state.dealWinner).toBeNull();
  });

  it("drops a deal nobody solves after 12 seconds, with no point", () => {
    let state = wait(fresh(), DEAL_TICKS - 1);
    expect(state.phase).toBe("open");
    expect(core.view(state, "p1").timeLeft).toBe(1);
    state = wait(state, 1);
    expect(state.phase).toBe("result");
    expect(state.scores).toEqual({ p1: 0, p2: 0 });
    expect(state.dealWinner).toBeNull();
    state = wait(state, RESULT_TICKS);
    expect(state.phase).toBe("open");
    expect(state.deal.index).toBe(2);
  });

  it("counts down the deal clock in the view", () => {
    const state = wait(fresh(), 100);
    expect(core.view(state, "p1").timeLeft).toBe(DEAL_TICKS - 100);
    expect(core.view(state, "p1").tick).toBe(100);
  });
});

describe("13 common symbol: winning", () => {
  it("ends the round at 10 points, for either seat", () => {
    for (const seat of ["p1", "p2"] as const) {
      let state = fresh(3);
      for (let i = 0; i < 9; i += 1) {
        state = win(state, seat);
        expect(core.outcome(state)).toBeNull();
      }
      expect(state.scores[seat]).toBe(9);
      state = tap(state, seat, shared(state));
      expect(core.outcome(state)).toEqual({ winner: seat });
      expect(core.actor(state)).toBeNull();
      expect(core.isLegal(state, seat === "p1" ? "p2" : "p1", tapAction(shared(state)))).toBe(
        false,
      );
    }
  });

  it("stops dealing once the round is won", () => {
    let state = fresh(3);
    for (let i = 0; i < 10; i += 1) state = win(state, "p1");
    expect(state.phase).toBe("result");
    const later = wait(state, 200);
    expect(later.deal).toEqual(state.deal);
    expect(later.tick).toBe(state.tick + 200);
  });

  it("never reports a draw", () => {
    let state = fresh(4);
    for (let i = 0; i < 9; i += 1) state = win(win(state, "p1"), "p2");
    expect(core.outcome(state)).toBeNull();
    expect(state.scores).toEqual({ p1: 9, p2: 9 });
  });
});

describe("13 common symbol: what a seat sees", () => {
  it("shows both cards and scores to both seats but never names the shared symbol while open", () => {
    const state = fresh();
    const a = core.view(state, "p1");
    const b = core.view(state, "p2");
    expect(a.cards).toEqual(b.cards);
    expect(a.you).toBe("p1");
    expect(b.you).toBe("p2");
    expect(a.revealed).toBeNull();
    expect(a.phase).toBe("open");
    expect(a.dealIndex).toBe(1);
    expect(JSON.stringify(a)).not.toContain("shared");
  });

  it("reveals the shared symbol and the winner once the deal is over", () => {
    const state = tap(fresh(), "p2", shared(fresh()));
    const view = core.view(state, "p1");
    expect(view.revealed).toBe(shared(state));
    expect(view.dealWinner).toBe("p2");
    expect(view.scores).toEqual({ p1: 0, p2: 1 });
  });
});

describe("13 common symbol: determinism", () => {
  it("gives the same match for the same seed and inputs", () => {
    const play = () => {
      let state = fresh(11);
      const rng = makeRng(2);
      for (let i = 0; i < 400; i += 1) {
        if (i % 60 === 30 && core.isLegal(state, "p1", tapAction(shared(state)))) {
          state = tap(state, "p1", shared(state));
        }
        state = core.step?.(state, { rng }) ?? state;
      }
      return state;
    };
    expect(play()).toEqual(play());
    expect(play().scores.p1).toBeGreaterThan(3);
  });
});
