import { describe, expect, it } from "vitest";
import { fresh, grab, makeRng, toCue, untilCue, wait } from "./helpers.testkit";
import { core, metadata } from "./index";
import {
  apply,
  CUE_TIMEOUT_TICKS,
  FLICKER_QUIET_TICKS,
  FLICKER_TICKS,
  isLegal,
  planFlickers,
  step,
  view,
  WAIT_MAX_SECONDS,
  WAIT_MIN_SECONDS,
} from "./rules";

describe("47 gem snatch: metadata and setup", () => {
  it("exports the id, kind, match rules and catalog metadata", () => {
    expect(core.id).toBe("47-gem-snatch");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 5, maxRounds: 9, roundEndTicks: 72 });
    expect(core.bot).toBeDefined();
    expect(metadata).toEqual({
      id: 47,
      slug: "gem-snatch",
      name: "Gem Snatch",
      arch: "RT",
      minTouchPoints: 2,
      hasBot: true,
    });
  });

  it("starts with a closed lid, a wait of 1.5 to 4.5 s and both seats free to grab", () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const state = fresh(seed);
      expect(untilCue(state)).toBeGreaterThanOrEqual(WAIT_MIN_SECONDS * 60);
      expect(untilCue(state)).toBeLessThanOrEqual(WAIT_MAX_SECONDS * 60);
    }
    const state = fresh();
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
    expect(view(state, "p1")).toMatchObject({
      phase: "waiting",
      lid: "closed",
      cueAge: null,
      arms: 1,
    });
  });

  it("draws different waits for different seeds, the same wait for the same seed", () => {
    const waits = new Set(Array.from({ length: 20 }, (_, i) => untilCue(fresh(i + 1))));
    expect(waits.size).toBeGreaterThan(10);
    expect(untilCue(fresh(3))).toBe(untilCue(fresh(3)));
  });
});

describe("47 gem snatch: flickers", () => {
  it("plans 0 to 2 flickers inside the wait, apart, never in the last 0.4 s", () => {
    const counts = new Set<number>();
    for (let seed = 1; seed <= 200; seed += 1) {
      const state = fresh(seed);
      counts.add(state.flickers.length);
      expect(state.flickers.length).toBeLessThanOrEqual(2);
      for (const start of state.flickers) {
        expect(start).toBeGreaterThanOrEqual(10);
        expect(start + FLICKER_TICKS).toBeLessThanOrEqual(state.round.cueAt - FLICKER_QUIET_TICKS);
      }
      if (state.flickers.length === 2) {
        expect((state.flickers[1] ?? 0) - (state.flickers[0] ?? 0)).toBeGreaterThanOrEqual(30);
      }
    }
    expect([...counts].sort()).toEqual([0, 1, 2]);
  });

  it("plans none when the wait is too short to fit one", () => {
    expect(planFlickers(makeRng(1), 0, 40)).toEqual([]);
  });

  it("shows a flicker in the view while it lasts, with the lid still closed", () => {
    const seed =
      Array.from({ length: 50 }, (_, i) => i + 1).find((s) => fresh(s).flickers.length > 0) ?? 1;
    const state = fresh(seed);
    const start = (state.flickers[0] ?? 0) - state.tick;
    const before = wait(state, start - 1);
    const during = wait(state, start);
    const after = wait(state, start + FLICKER_TICKS);
    expect(view(before, "p1")).toMatchObject({ flicker: false, flickerCount: 0 });
    expect(view(during, "p1")).toMatchObject({ flicker: true, flickerCount: 1, lid: "closed" });
    expect(view(after, "p1")).toMatchObject({ flicker: false, flickerCount: 1 });
  });

  it("keeps the wait length out of the view", () => {
    const keys = Object.keys(view(fresh(), "p2")).sort();
    expect(keys).toEqual(
      [
        "arms",
        "cueAge",
        "flicker",
        "flickerCount",
        "grabs",
        "lid",
        "phase",
        "tick",
        "verdict",
        "winner",
        "you",
      ].sort(),
    );
    expect(JSON.stringify(view(fresh(), "p2"))).not.toContain("cueAt");
  });
});

describe("47 gem snatch: the grab", () => {
  it("opens the lid on time and gives the grab to the first seat after it", () => {
    const state = fresh(2);
    const last = wait(state, untilCue(state) - 1);
    expect(view(last, "p1").lid).toBe("closed");
    const cued = toCue(state);
    expect(view(cued, "p1")).toMatchObject({ phase: "cued", lid: "open", cueAge: 0 });
    const pending = grab(cued, "p2");
    expect(pending.winner).toBeNull();
    const won = wait(pending, 1);
    expect(won.winner).toBe("p2");
    expect(core.outcome(won)).toEqual({ winner: "p2" });
    expect(core.actor(won)).toBeNull();
    expect(core.score?.(won)).toEqual({ p1: 0, p2: 1 });
    expect(view(won, "p1")).toMatchObject({ verdict: "grab", lid: "open", winner: "p2" });
  });

  it("breaks a same-step grab with a seeded coin, whatever order the grabs were read in", () => {
    const cued = toCue(fresh(2));
    const first = grab(cued, "p1");
    expect(core.isLegal(first, "p1", { type: "grab" })).toBe(false);
    expect(core.isLegal(first, "p2", { type: "grab" })).toBe(true);
    const winners = new Set<string | null>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const a = wait(grab(grab(cued, "p1"), "p2"), 1, seed);
      const b = wait(grab(grab(cued, "p2"), "p1"), 1, seed);
      expect(a.winner).not.toBeNull();
      expect(b.winner).toBe(a.winner);
      winners.add(a.winner);
    }
    expect([...winners].sort()).toEqual(["p1", "p2"]);
  });

  it("lets a seat win a step after the cue shows", () => {
    const cued = wait(toCue(fresh(4)), 20);
    expect(view(cued, "p1").cueAge).toBe(20);
    expect(wait(grab(cued, "p1"), 1).winner).toBe("p1");
  });

  it("treats a grab on the very step the lid is due as a hit", () => {
    const state = fresh(6);
    const due = { ...state, tick: state.round.cueAt };
    expect(wait(grab(due, "p1"), 1).winner).toBe("p1");
  });

  it("freezes once the round is decided", () => {
    const won = wait(grab(toCue(fresh(2)), "p1"), 1);
    expect(step(won, makeRng(1))).toBe(won);
  });
});

describe("47 gem snatch: false starts", () => {
  it("settles an early grab in the next step: the other seat wins and the lid stays shut", () => {
    const early = grab(fresh(3), "p1");
    expect(early.winner).toBeNull();
    expect(core.outcome(early)).toBeNull();
    const settled = wait(early, 1);
    expect(settled.winner).toBe("p2");
    expect(core.outcome(settled)).toEqual({ winner: "p2" });
    expect(view(settled, "p2")).toMatchObject({ verdict: "false-start", lid: "closed" });
    expect(core.score?.(settled)).toEqual({ p1: 0, p2: 1 });
  });

  it("counts a twitch during a flicker as a false start", () => {
    const seed =
      Array.from({ length: 50 }, (_, i) => i + 1).find((s) => fresh(s).flickers.length > 0) ?? 1;
    const state = fresh(seed);
    const during = wait(state, (state.flickers[0] ?? 0) - state.tick + 3);
    expect(view(during, "p1").flicker).toBe(true);
    expect(wait(grab(during, "p2"), 1).winner).toBe("p1");
  });

  it("voids the wait when both seats jump the gun in the same step, then re-arms", () => {
    const state = fresh(3);
    const both = grab(grab(state, "p1"), "p2");
    const settled = wait(both, 1);
    expect(settled.winner).toBeNull();
    expect(settled.arms).toBe(2);
    expect(settled.verdict).toBe("void");
    expect(settled.early).toEqual({ p1: false, p2: false });
    expect(settled.round.phase).toBe("waiting");
    expect(untilCue(settled)).toBeGreaterThanOrEqual(90);
    expect(core.isLegal(settled, "p1", { type: "grab" })).toBe(true);
  });

  it("does not let a seat grab early twice in one step", () => {
    const early = grab(fresh(3), "p1");
    expect(isLegal(early, "p1", { type: "grab" })).toBe(false);
    expect(isLegal(early, "p2", { type: "grab" })).toBe(true);
  });
});

describe("47 gem snatch: nobody grabs", () => {
  it("voids the round 5 s after the lid opens and re-arms with a new wait", () => {
    const cued = toCue(fresh(5));
    const nearly = wait(cued, CUE_TIMEOUT_TICKS - 1);
    expect(nearly.round.phase).toBe("cued");
    const rearmed = wait(cued, CUE_TIMEOUT_TICKS);
    expect(rearmed.winner).toBeNull();
    expect(rearmed.arms).toBe(2);
    expect(rearmed.verdict).toBe("void");
    expect(view(rearmed, "p1")).toMatchObject({ phase: "waiting", lid: "closed", arms: 2 });
    expect(untilCue(rearmed)).toBeGreaterThanOrEqual(90);
  });

  it("ignores a grab that lands after the timeout and re-arms on the next step", () => {
    const late = { ...toCue(fresh(5)), tick: toCue(fresh(5)).round.cueAt + CUE_TIMEOUT_TICKS };
    const grabbed = grab(late, "p1");
    expect(grabbed.winner).toBeNull();
    expect(wait(grabbed, 1).arms).toBe(2);
  });
});

describe("47 gem snatch: illegal inputs", () => {
  const state = fresh();
  it.each([
    ["another action type", { type: "tap" }],
    ["no action", null],
    ["an empty action", {}],
  ])("refuses %s", (_name, action) => {
    expect(isLegal(state, "p1", action as never)).toBe(false);
    expect(() => apply(state, "p1", action as never)).toThrow(/47-gem-snatch/);
  });

  it("refuses an unknown seat and any grab after the round is decided", () => {
    expect(isLegal(state, "p3" as never, { type: "grab" })).toBe(false);
    const won = wait(grab(toCue(fresh(2)), "p1"), 1);
    expect(isLegal(won, "p2", { type: "grab" })).toBe(false);
    expect(() => apply(won, "p2", { type: "grab" })).toThrow(/cannot grab/);
  });
});

describe("47 gem snatch: determinism", () => {
  it("replays the same round from the same seed and inputs", () => {
    const play = () => {
      let state = fresh(11);
      for (let i = 0; i < 500; i += 1) {
        state = wait(state, 1, 90 + i);
        if (i === 200) state = grab(state, "p2");
      }
      return state;
    };
    expect(play()).toEqual(play());
  });
});
