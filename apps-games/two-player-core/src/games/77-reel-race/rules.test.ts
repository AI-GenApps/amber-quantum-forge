import { describe, expect, it } from "vitest";
import { blob, empty, fresh, mash, send, still, tap, wait, withPond } from "./helpers.testkit";
import { aimAngle, core } from "./index";
import {
  AIM_AMPLITUDE,
  BIG_NEED,
  CAST_SPEED,
  DEPTH,
  FISH_BOTTOM,
  FISH_TOP,
  HALF_WIDTH,
  LOCKOUT_TICKS,
  MAX_FISH,
  makeFish,
  RESPAWN_TICKS,
  reachOf,
  SMALL_NEED,
  unit,
} from "./pond";
import { GUARD_TICKS, SWING_PERIOD, TAP_GAP, WIN_POINTS } from "./rules";

const FISH_AHEAD = [still(1, 0, 100)];

describe("77 reel race: setup", () => {
  it("gives both ponds the same school: 6 fish and 1 or 2 jellyfish", () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const state = fresh(seed);
      expect(state.seats.p1.pond).toEqual(state.seats.p2.pond);
      const { fish, jelly } = state.seats.p1.pond;
      expect(fish).toHaveLength(MAX_FISH);
      expect([1, 2]).toContain(jelly.length);
      for (const f of fish) {
        expect(f.y).toBeGreaterThanOrEqual(FISH_TOP);
        expect(f.y).toBeLessThanOrEqual(FISH_BOTTOM);
        expect(Math.abs(f.vx)).toBeGreaterThanOrEqual(40);
        expect(Math.abs(f.vx)).toBeLessThanOrEqual(90);
        expect(Math.abs(f.x)).toBeLessThanOrEqual(HALF_WIDTH);
      }
    }
    expect(fresh(1).seats.p1.pond).not.toEqual(fresh(2).seats.p1.pond);
  });

  it("makes about one fish in four big", () => {
    const bigs = Array.from({ length: 2000 }, (_, n) => makeFish(7, n, false)).filter((f) => f.big);
    expect(bigs.length).toBeGreaterThan(400);
    expect(bigs.length).toBeLessThan(600);
    const hash = Array.from({ length: 1000 }, (_, i) => unit(3, i, 5));
    expect(Math.min(...hash)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...hash)).toBeLessThan(1);
  });

  it("describes the match: one round, 25 points", () => {
    expect(core.id).toBe("77-reel-race");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(WIN_POINTS).toBe(25);
    expect(core.actor(fresh())).toBe("both");
    expect(core.outcome(fresh())).toBeNull();
    expect(core.score?.(fresh())).toEqual({ p1: 0, p2: 0 });
  });

  it("is deterministic", () => {
    expect(fresh(3)).toEqual(fresh(3));
    expect(wait(tap(fresh(3), "p1"), 400)).toEqual(wait(tap(fresh(3), "p1"), 400));
  });
});

describe("77 reel race: aim and cast", () => {
  it("swings plus and minus 50 degrees about 0.7 times a second", () => {
    expect(aimAngle(0, 0)).toBe(0);
    let peak = 0;
    for (let t = 0; t < SWING_PERIOD; t += 1) peak = Math.max(peak, Math.abs(aimAngle(t, 0)));
    expect(peak).toBeCloseTo(AIM_AMPLITUDE, 2);
    expect(aimAngle(SWING_PERIOD, 0)).toBeCloseTo(0, 1);
    expect(core.view(fresh(), "p1").hook.angle).toBe(aimAngle(0, fresh().swing));
  });

  it("casts along the swing angle at the tap, at 420 pt/s", () => {
    const state = wait(withPond("p1", empty), 21);
    const swing = aimAngle(state.tick, state.swing);
    const cast = tap(state, "p1");
    expect(cast.seats.p1.pond.hook.phase).toBe("flying");
    expect(cast.seats.p1.pond.hook.angle).toBe(swing);
    const flown = wait(cast, 10);
    expect(flown.seats.p1.pond.hook.r).toBeCloseTo(10 * CAST_SPEED, 6);
    const view = core.view(flown, "p1").hook;
    expect(view.x).toBeCloseTo(view.r * Math.sin(swing), 6);
    expect(view.y).toBeCloseTo(view.r * Math.cos(swing), 6);
    expect(view.angle).toBe(swing);
  });

  it("flies to the far end of the pond, then reels back by itself at 260 pt/s", () => {
    let state = tap(withPond("p1", empty), "p1");
    let steps = 0;
    while (state.seats.p1.pond.hook.phase === "flying") {
      state = wait(state, 1);
      steps += 1;
    }
    expect(state.seats.p1.pond.hook.phase).toBe("return");
    expect(steps).toBe(Math.ceil(DEPTH / CAST_SPEED));
    let back = 0;
    while (state.seats.p1.pond.hook.phase === "return") {
      state = wait(state, 1);
      back += 1;
    }
    expect(back).toBeGreaterThan(100);
    expect(state.seats.p1.pond.hook.phase).toBe("aim");
    expect(state.seats.p1.pond.hook.r).toBe(0);
    expect(state.seats.p1.points).toBe(0);
  });

  it("ends a slanted cast at the side wall of the pond", () => {
    expect(reachOf(0)).toBe(DEPTH);
    expect(reachOf(AIM_AMPLITUDE)).toBeCloseTo(HALF_WIDTH / Math.sin(AIM_AMPLITUDE), 6);
    expect(reachOf(-AIM_AMPLITUDE)).toBeCloseTo(reachOf(AIM_AMPLITUDE), 6);
  });

  it("only counts taps in the aim phase and while a fish is on the line", () => {
    const flying = tap(withPond("p1", empty), "p1");
    const later = wait(flying, 5);
    expect(core.isLegal(later, "p1", { type: "tap" })).toBe(false);
    expect(core.view(later, "p1").ready).toBe(false);
    expect(core.legalActions?.(later, "p1")).toEqual([]);
    expect(() => tap(later, "p1")).toThrow(/cannot tap/);
    expect(core.legalActions?.(fresh(), "p1")).toEqual([{ type: "tap" }]);
    const back = wait(later, 90);
    expect(back.seats.p1.pond.hook.phase).toBe("return");
    expect(core.isLegal(back, "p1", { type: "tap" })).toBe(false);
  });

  it("caps a seat at 30 taps a second", () => {
    const state = tap(withPond("p1", empty), "p1");
    expect(TAP_GAP).toBe(2);
    expect(core.isLegal(state, "p1", { type: "tap" })).toBe(false);
    const hooked = withPond("p1", { ...empty, fish: FISH_AHEAD });
    let line = wait(tap(hooked, "p1"), 30);
    expect(line.seats.p1.pond.hook.phase).toBe("reel");
    line = tap(line, "p1");
    expect(core.isLegal(line, "p1", { type: "tap" })).toBe(false);
    expect(core.isLegal(wait(line, 1), "p1", { type: "tap" })).toBe(false);
    expect(core.isLegal(wait(line, 2), "p1", { type: "tap" })).toBe(true);
  });

  it("rejects malformed input", () => {
    for (const bad of [{ type: "drop" }, { type: "tapp" }, null, "tap", 7]) {
      expect(core.isLegal(fresh(), "p1", bad as never)).toBe(false);
    }
    expect(() => send(fresh(), "p1", { type: "drop" } as never)).toThrow();
  });
});

describe("77 reel race: hooking and reeling", () => {
  const hook = (fish = FISH_AHEAD) => {
    let state = tap(withPond("p1", { fish, jelly: [] }), "p1");
    while (state.seats.p1.pond.hook.phase === "flying") state = wait(state, 1);
    return state;
  };

  it("hooks the fish the line touches: the fish leaves the school and a replacement is due", () => {
    const state = hook();
    const { pond } = state.seats.p1;
    expect(pond.hook.phase).toBe("reel");
    expect(pond.hook.caught).toMatchObject({ big: false, need: SMALL_NEED, pulls: 0 });
    expect(pond.fish).toHaveLength(0);
    expect(pond.respawns).toEqual([state.tick + RESPAWN_TICKS]);
    expect(core.view(state, "p1").hook.reel).toEqual({ big: false, pulls: 0, need: 8 });
    expect(pond.hook.r).toBeGreaterThan(70);
    expect(pond.hook.r).toBeLessThan(110);
  });

  it("pulls 1/n of the way home with each tap and lands a small fish after 8 taps for 1 point", () => {
    let state = hook();
    const from = state.seats.p1.pond.hook.r;
    state = mash(state, "p1", 1);
    expect(state.seats.p1.pond.hook.r).toBeCloseTo(from * (1 - 1 / 8), 6);
    state = mash(state, "p1", 6);
    expect(state.seats.p1.points).toBe(0);
    expect(state.seats.p1.pond.hook.r).toBeCloseTo(from * (1 / 8), 6);
    state = tap(state, "p1");
    expect(state.seats.p1.points).toBe(1);
    expect(state.seats.p1.pond.hook.phase).toBe("aim");
    expect(state.seats.p1.pond.hook.r).toBe(0);
    expect(core.score?.(state)).toEqual({ p1: 1, p2: 0 });
  });

  it("needs 16 taps for a big fish and scores 2", () => {
    let state = hook([still(2, 0, 100, true)]);
    expect(state.seats.p1.pond.hook.caught?.need).toBe(BIG_NEED);
    state = mash(state, "p1", 15);
    expect(state.seats.p1.points).toBe(0);
    state = tap(state, "p1");
    expect(state.seats.p1.points).toBe(2);
  });

  it("does not let a catch change the rival's pond", () => {
    const caught = hook();
    const idle = wait(withPond("p1", { fish: FISH_AHEAD, jelly: [] }), caught.tick);
    expect(caught.seats.p1.pond.fish).toHaveLength(0);
    expect(caught.seats.p2.pond).toEqual(idle.seats.p2.pond);
    expect(fresh(5).seats.p2.pond).toEqual(fresh(5).seats.p1.pond);
  });

  it("brings in a replacement fish 0.8 s after a catch or a fish swimming out", () => {
    const out = withPond("p1", {
      fish: [{ ...still(9, HALF_WIDTH + 40, 200), vx: 60 }],
      jelly: [],
    });
    const gone = wait(out, 2);
    expect(gone.seats.p1.pond.fish).toHaveLength(0);
    expect(gone.seats.p1.pond.respawns).toEqual([1 + RESPAWN_TICKS]);
    const back = wait(gone, RESPAWN_TICKS - 1);
    expect(back.seats.p1.pond.fish).toHaveLength(1);
    expect(back.seats.p1.pond.respawns).toEqual([]);
    expect(back.seats.p1.pond.made).toBe(MAX_FISH + 1);
    const fish = back.seats.p1.pond.fish[0];
    expect(Math.abs(fish?.x ?? 0)).toBeGreaterThan(HALF_WIDTH);
    const settled = wait(back, 600);
    expect(settled.seats.p1.pond.fish.length).toBeLessThanOrEqual(MAX_FISH);
  });

  it("keeps a swarm of 6 fish through a whole stalled round", () => {
    const state = wait(fresh(2), 3000);
    expect(state.seats.p1.pond.fish.length + state.seats.p1.pond.respawns.length).toBe(MAX_FISH);
  });
});

describe("77 reel race: jellyfish", () => {
  it("zaps the line: it snaps back at once with nothing and the seat is locked out for 0.8 s", () => {
    let state = tap(withPond("p1", { fish: FISH_AHEAD, jelly: [blob(0, 60)] }), "p1");
    while (state.seats.p1.pond.hook.phase === "flying") state = wait(state, 1);
    const { hook } = state.seats.p1.pond;
    expect(hook.phase).toBe("locked");
    expect(hook.r).toBe(0);
    expect(state.seats.p1.pond.fish).toHaveLength(1);
    expect(core.view(state, "p1").hook.lockLeft).toBe(LOCKOUT_TICKS);
    expect(core.isLegal(state, "p1", { type: "tap" })).toBe(false);
    expect(core.isLegal(wait(state, LOCKOUT_TICKS - 1), "p1", { type: "tap" })).toBe(false);
    const free = wait(state, LOCKOUT_TICKS);
    expect(free.seats.p1.pond.hook.phase).toBe("aim");
    expect(core.isLegal(free, "p1", { type: "tap" })).toBe(true);
    expect(core.view(free, "p1").hook.lockLeft).toBe(0);
  });

  it("drifts at 25 pt/s and turns round at the walls", () => {
    const state = withPond("p1", { fish: [], jelly: [{ x: 100, y: 200, vx: 25 }] });
    expect(wait(state, 60).seats.p1.pond.jelly[0]?.x).toBeCloseTo(125, 6);
    const wall = withPond("p1", { fish: [], jelly: [{ x: 170, y: 200, vx: 25 }] });
    let next = wall;
    for (let i = 0; i < 600; i += 1) {
      next = wait(next, 1);
      expect(Math.abs(next.seats.p1.pond.jelly[0]?.x ?? 0)).toBeLessThanOrEqual(HALF_WIDTH - 24);
    }
    expect(next.seats.p1.pond.jelly[0]?.vx).not.toBeUndefined();
  });

  it("zaps before it hooks when both are on the line at once", () => {
    let state = tap(withPond("p1", { fish: [still(1, 0, 100)], jelly: [blob(0, 100)] }), "p1");
    while (state.seats.p1.pond.hook.phase === "flying") state = wait(state, 1);
    expect(state.seats.p1.pond.hook.phase).toBe("locked");
  });
});

describe("77 reel race: winning", () => {
  const nearly = (points: number, big = false) => {
    let state = tap(withPond("p1", { fish: [still(1, 0, 100, big)], jelly: [] }), "p1");
    while (state.seats.p1.pond.hook.phase === "flying") state = wait(state, 1);
    return {
      ...state,
      seats: { ...state.seats, p1: { ...state.seats.p1, points } },
    };
  };

  it("ends the round the moment a seat lands the fish that makes 25 points", () => {
    const state = mash(nearly(24), "p1", 7);
    expect(state.result).toBeNull();
    const done = tap(state, "p1");
    expect(done.seats.p1.points).toBe(25);
    expect(done.result).toBe("p1");
    expect(core.outcome(done)).toEqual({ winner: "p1" });
    expect(core.actor(done)).toBeNull();
    expect(core.isLegal(done, "p2", { type: "tap" })).toBe(false);
  });

  it("lets a big fish carry a seat past 25", () => {
    const done = tap(mash(nearly(24, true), "p1", 15), "p1");
    expect(done.seats.p1.points).toBe(26);
    expect(done.result).toBe("p1");
  });

  it("gives seat 2 the win when it gets there first", () => {
    let state = tap(withPond("p2", { fish: FISH_AHEAD, jelly: [] }), "p2");
    while (state.seats.p2.pond.hook.phase === "flying") state = wait(state, 1);
    state = { ...state, seats: { ...state.seats, p2: { ...state.seats.p2, points: 24 } } };
    expect(tap(mash(state, "p2", 7), "p2").result).toBe("p2");
  });

  it("ends a stalled match after 180 s: the leader wins, equal points draw", () => {
    const state = fresh();
    const nearEnd = { ...state, tick: GUARD_TICKS - 1 };
    expect(core.step?.(nearEnd, { rng: state as never })?.result).toBe("draw");
    const lead = {
      ...nearEnd,
      seats: { ...nearEnd.seats, p2: { ...nearEnd.seats.p2, points: 4 } },
    };
    expect(wait(lead, 1).result).toBe("p2");
    const other = {
      ...nearEnd,
      seats: { ...nearEnd.seats, p1: { ...nearEnd.seats.p1, points: 4 } },
    };
    expect(wait(other, 1).result).toBe("p1");
    expect(wait(nearEnd, 0).result).toBeNull();
    const done = wait(lead, 1);
    expect(wait(done, 5)).toBe(done);
  });
});

describe("77 reel race: view", () => {
  it("shows the seat's own pond and both seats' points", () => {
    const state = withPond("p2", { fish: FISH_AHEAD, jelly: [] });
    const mine = core.view(state, "p2");
    const rival = core.view(state, "p1");
    expect(mine.fish).toEqual(FISH_AHEAD);
    expect(rival.fish).toHaveLength(MAX_FISH);
    expect(mine.points).toEqual(rival.points);
    expect(mine.you).toBe("p2");
    expect(mine.ready).toBe(true);
    expect(mine.result).toBeNull();
    expect(mine.hook.reel).toBeNull();
    expect(mine.hook.phase).toBe("aim");
    expect(mine.swing).toBe(state.swing);
  });
});
