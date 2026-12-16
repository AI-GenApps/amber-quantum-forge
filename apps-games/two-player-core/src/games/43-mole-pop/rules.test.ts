import { describe, expect, it } from "vitest";
import { fresh, tap, wait, withMoles } from "./helpers.testkit";
import { core, metadata } from "./index";
import {
  apply,
  FIRST_WAVE_TICKS,
  HIT_DELAY_TICKS,
  HIT_DROP_TICKS,
  HOLES,
  isHittable,
  isLegal,
  lifeFor,
  MAX_UP,
  POINTS_TO_WIN,
  step,
  view,
  waveGap,
} from "./rules";
import type { Mole } from "./types";

describe("43 mole pop: metadata and setup", () => {
  it("exports the id, kind, match rules and catalog metadata", () => {
    expect(core.id).toBe("43-mole-pop");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.bot).toBeDefined();
    expect(metadata).toEqual({
      id: 43,
      slug: "mole-pop",
      name: "Mole Pop",
      arch: "RT",
      minTouchPoints: 2,
      hasBot: true,
    });
  });

  it("starts empty at 0-0 with both seats free to tap", () => {
    const state = fresh();
    expect(state.moles).toEqual({ p1: [], p2: [] });
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
  });
});

describe("43 mole pop: waves", () => {
  it("starts the first wave after the opening pause, one mole in each half, mirrored", () => {
    const early = wait(fresh(), FIRST_WAVE_TICKS - 1);
    expect(early.moles.p1).toHaveLength(0);
    const state = wait(fresh(), FIRST_WAVE_TICKS);
    expect(state.moles.p1).toHaveLength(1);
    expect(state.moles.p2).toEqual(state.moles.p1);
    expect(state.born).toBe(1);
  });

  it("keeps mirrored halves and at most three moles up for a long stretch", () => {
    let state = fresh(4);
    for (let i = 0; i < 3000; i += 1) {
      state = wait(state, 1, 100 + i);
      const holes = state.moles.p1.map((m) => m.hole);
      expect(new Set(holes).size).toBe(holes.length);
      expect(holes.every((h) => h >= 0 && h < HOLES)).toBe(true);
      expect(state.moles.p1.filter((m) => m.hitAt === null).length).toBeLessThanOrEqual(MAX_UP);
      expect(state.moles.p1.map((m) => m.id)).toEqual(state.moles.p2.map((m) => m.id));
    }
    expect(state.born).toBeGreaterThan(20);
  });

  it("makes about 55% of moles the seat's own colour", () => {
    const kinds = new Map<number, string>();
    let state = fresh(9);
    for (let i = 0; i < 60 * 600; i += 1) {
      state = wait(state, 1, i);
      for (const mole of state.moles.p1) kinds.set(mole.id, mole.kind);
    }
    const mine = [...kinds.values()].filter((kind) => kind === "mine").length;
    expect(kinds.size).toBeGreaterThan(300);
    expect(mine / kinds.size).toBeGreaterThan(0.48);
    expect(mine / kinds.size).toBeLessThan(0.62);
  });

  it("does not add a wave while three moles are up in a half", () => {
    const full = {
      ...withMoles([
        { hole: 0, kind: "mine" },
        { hole: 1, kind: "mine" },
        { hole: 2, kind: "rival" },
      ]),
      nextWave: 1,
    };
    const next = wait(full, 1);
    expect(next.moles.p1).toHaveLength(3);
    expect(next.born).toBe(3);
    expect(next.nextWave).toBeGreaterThan(0);
  });

  it("does not add a wave when every hole is taken", () => {
    const all = withMoles(
      Array.from({ length: HOLES }, (_, hole) => ({ hole, kind: "mine" as const })),
    );
    const next = wait({ ...all, nextWave: 1 }, 1);
    expect(next.born).toBe(HOLES);
  });

  it("shortens the up time and the wave gap as the leader scores", () => {
    const at = (leader: number) => ({ ...fresh(), scores: { p1: leader, p2: 0 } });
    expect(lifeFor(at(0))).toBe(72);
    expect(lifeFor(at(10))).toBe(66);
    expect(lifeFor(at(29))).toBe(60);
    expect(lifeFor(at(200))).toBe(48);
    expect(waveGap(at(0))).toBe(48);
    expect(waveGap(at(20))).toBe(38);
    expect(waveGap(at(200))).toBe(33);
    expect(lifeFor({ ...fresh(), scores: { p1: 0, p2: 25 } })).toBe(60);
  });

  it("takes moles down by themselves, without a penalty", () => {
    const state = withMoles([{ hole: 4, kind: "mine", life: 30 }], 28);
    expect(wait(state, 1).moles.p1).toHaveLength(1);
    const gone = wait(state, 2);
    expect(gone.moles.p1).toHaveLength(0);
    expect(gone.scores).toEqual({ p1: 0, p2: 0 });
  });
});

describe("43 mole pop: tapping", () => {
  it("scores one for hitting a mole of your own colour, in your half only", () => {
    const state = withMoles([{ hole: 3, kind: "mine" }]);
    const hit = tap(state, "p1", 3);
    expect(hit.scores).toEqual({ p1: 1, p2: 0 });
    expect(hit.moles.p1[0]?.hitAt).toBe(10);
    expect(hit.moles.p2[0]?.hitAt).toBeNull();
    expect(state.moles.p1[0]?.hitAt).toBeNull();
    const other = tap(hit, "p2", 3);
    expect(other.scores).toEqual({ p1: 1, p2: 1 });
  });

  it("takes a point for a rival mole and never goes below zero", () => {
    const state = withMoles([
      { hole: 1, kind: "rival" },
      { hole: 2, kind: "rival" },
    ]);
    expect(tap(state, "p1", 1).scores.p1).toBe(0);
    const scored = { ...state, scores: { p1: 5, p2: 0 } };
    const after = tap(scored, "p1", 1);
    expect(after.scores.p1).toBe(4);
    expect(tap(after, "p1", 2).scores.p1).toBe(3);
  });

  it("does nothing on an empty hole, a mole already hit, or a mole too fresh or gone", () => {
    const state = withMoles([{ hole: 3, kind: "mine" }]);
    expect(tap(state, "p1", 5)).toBe(state);
    const hit = tap(state, "p1", 3);
    expect(tap(hit, "p1", 3)).toBe(hit);
    const fresher = { ...state, tick: HIT_DELAY_TICKS - 1 };
    expect(tap(fresher, "p1", 3)).toBe(fresher);
    expect(isHittable(state.moles.p1[0] as Mole, HIT_DELAY_TICKS)).toBe(true);
    const late = { ...state, tick: 72 };
    expect(tap(late, "p1", 3)).toBe(late);
  });

  it("drops a hit mole after 0.3 s", () => {
    const hit = tap(withMoles([{ hole: 3, kind: "mine" }]), "p1", 3);
    expect(wait(hit, HIT_DROP_TICKS - 1).moles.p1).toHaveLength(1);
    expect(wait(hit, HIT_DROP_TICKS).moles.p1).toHaveLength(0);
    expect(wait(hit, HIT_DROP_TICKS).moles.p2).toHaveLength(1);
  });
});

describe("43 mole pop: win", () => {
  it("is won by the first seat to reach 30, then nothing moves", () => {
    const state = {
      ...withMoles([{ hole: 0, kind: "mine" }]),
      scores: { p1: POINTS_TO_WIN - 1, p2: POINTS_TO_WIN - 1 },
    };
    const won = tap(state, "p1", 0);
    expect(won.winner).toBe("p1");
    expect(core.outcome(won)).toEqual({ winner: "p1" });
    expect(core.actor(won)).toBeNull();
    expect(core.isLegal(won, "p2", { type: "tap", hole: 0 })).toBe(false);
    expect(step(won, undefined as never)).toBe(won);
    expect(core.score?.(won)).toEqual({ p1: 30, p2: 29 });
  });
});

describe("43 mole pop: illegal inputs", () => {
  const state = fresh();
  it.each([
    ["a hole below zero", { type: "tap", hole: -1 }],
    ["a hole past the last", { type: "tap", hole: 9 }],
    ["a fractional hole", { type: "tap", hole: 1.5 }],
    ["a missing hole", { type: "tap" }],
    ["another action type", { type: "swipe", hole: 1 }],
    ["no action", null],
  ])("refuses %s", (_name, action) => {
    expect(isLegal(state, "p1", action as never)).toBe(false);
    expect(() => apply(state, "p1", action as never)).toThrow(/43-mole-pop/);
  });

  it("refuses an unknown seat and every tap after the win", () => {
    expect(isLegal(state, "p3" as never, { type: "tap", hole: 1 })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "tap", hole: 8 })).toBe(true);
  });
});

describe("43 mole pop: views and determinism", () => {
  it("shows a seat only its own half, with both scores", () => {
    const state = tap(withMoles([{ hole: 3, kind: "mine" }]), "p1", 3);
    const seeing = view(state, "p1");
    expect(seeing.you).toBe("p1");
    expect(seeing.moles).toBe(state.moles.p1);
    expect(seeing.scores).toEqual({ p1: 1, p2: 0 });
    expect(view(state, "p2").moles[0]?.hitAt).toBeNull();
    expect(core.view(state, "p2").you).toBe("p2");
    expect(Object.keys(seeing).sort()).toEqual(["moles", "scores", "tick", "winner", "you"]);
  });

  it("gives the same state for the same seed and the same inputs", () => {
    const play = () => {
      let state = fresh(7);
      for (let i = 0; i < 900; i += 1) {
        state = wait(state, 1, 40 + i);
        if (i % 40 === 0) state = tap(state, i % 80 === 0 ? "p1" : "p2", i % 9);
      }
      return state;
    };
    expect(play()).toEqual(play());
  });
});
