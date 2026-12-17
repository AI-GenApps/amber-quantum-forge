import { describe, expect, it } from "vitest";
import type { Seat } from "../../match/seats";
import { DECOY, FRUIT, fresh, makeRng, showing, slash, toIcon, wait } from "./helpers.testkit";
import { core, DECOYS, FRUITS, metadata, type SlashState } from "./index";
import {
  apply,
  GAP_MAX_SECONDS,
  GAP_MIN_SECONDS,
  ICON_TICKS,
  isLegal,
  LOCKOUT_TICKS,
  POINTS_TO_WIN,
  SLICED_TICKS,
  step,
  view,
} from "./rules";

describe("110 fruit slash: metadata and setup", () => {
  it("exports the id, kind, match rules and catalog metadata", () => {
    expect(core.id).toBe("110-fruit-slash");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.bot).toBeDefined();
    expect(metadata).toEqual({
      id: 110,
      slug: "fruit-slash",
      name: "Fruit Slash",
      arch: "RT",
      minTouchPoints: 2,
      hasBot: true,
    });
  });

  it("starts in a blank gap of 0.5 to 1.4 s at 0-0 with both seats free", () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const { gapLength } = fresh(seed);
      expect(gapLength).toBeGreaterThanOrEqual(GAP_MIN_SECONDS * 60);
      expect(gapLength).toBeLessThanOrEqual(GAP_MAX_SECONDS * 60);
    }
    const state = fresh();
    expect(state.phase).toBe("gap");
    expect(state.icon).toBeNull();
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
  });
});

describe("110 fruit slash: the icon stream", () => {
  it("shows an icon when the gap ends and takes it away after 1.2 s", () => {
    const state = fresh(2);
    const last = wait(state, state.gapLength - 1);
    expect(last.phase).toBe("gap");
    const shown = wait(state, state.gapLength);
    expect(shown.phase).toBe("icon");
    expect(shown.shown).toBe(1);
    expect(shown.icon).not.toBeNull();
    expect(wait(shown, ICON_TICKS - 1).phase).toBe("icon");
    const gone = wait(shown, ICON_TICKS);
    expect(gone.phase).toBe("gap");
    expect(gone.icon).toBeNull();
    expect(gone.scores).toEqual({ p1: 0, p2: 0 });
    expect(gone.gapLength).toBeGreaterThanOrEqual(30);
    expect(gone.gapLength).toBeLessThanOrEqual(84);
  });

  it("draws about 35% fruits from 4 fruits and 65% decoys from 4 decoys", () => {
    let state = fresh(3);
    const seen: Record<string, number> = {};
    let fruits = 0;
    let total = 0;
    let lastShown = 0;
    for (let i = 0; i < 60 * 1500; i += 1) {
      state = wait(state, 1, i);
      if (state.shown !== lastShown && state.icon) {
        lastShown = state.shown;
        total += 1;
        if (state.icon.kind === "fruit") fruits += 1;
        seen[state.icon.name] = (seen[state.icon.name] ?? 0) + 1;
      }
    }
    expect(total).toBeGreaterThan(500);
    expect(fruits / total).toBeGreaterThan(0.3);
    expect(fruits / total).toBeLessThan(0.4);
    expect(Object.keys(seen).sort()).toEqual([...FRUITS, ...DECOYS].sort());
  });
});

/** A tap, then the step that settles it. */
const cut = (state: SlashState, seat: Seat): SlashState => wait(slash(state, seat), 1);

describe("110 fruit slash: slicing", () => {
  it("scores one for the first tap on a fruit and ends the icon", () => {
    const state = showing(FRUIT);
    const pending = slash(state, "p2");
    expect(pending.scores).toEqual({ p1: 0, p2: 0 });
    expect(pending.phase).toBe("icon");
    const sliced = wait(pending, 1);
    expect(sliced.scores).toEqual({ p1: 0, p2: 1 });
    expect(sliced.phase).toBe("sliced");
    expect(sliced.slicedBy).toBe("p2");
    expect(state.scores.p2).toBe(0);
    expect(view(sliced, "p1")).toMatchObject({ slicedBy: "p2", phase: "sliced", iconAge: null });
  });

  it("ignores taps in the beat after a slice, then starts a new gap", () => {
    // The settling step is the first step of the beat.
    const sliced = cut(showing(FRUIT), "p1");
    expect(slash(sliced, "p2")).toBe(sliced);
    expect(sliced.locks.p2).toBe(0);
    const after = wait(sliced, SLICED_TICKS - 2);
    expect(after.phase).toBe("sliced");
    const gap = wait(sliced, SLICED_TICKS - 1);
    expect(gap.phase).toBe("gap");
    expect(gap.slicedBy).toBeNull();
    expect(gap.icon).toBeNull();
    expect(gap.gapLength).toBeGreaterThanOrEqual(30);
  });

  it("breaks a same-step tap with a seeded coin, whatever order the taps were read in", () => {
    const state = showing(FRUIT);
    const one = slash(state, "p2");
    expect(core.isLegal(one, "p2", { type: "slash" })).toBe(false);
    expect(core.isLegal(one, "p1", { type: "slash" })).toBe(true);
    const winners = new Set<string | null>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const a = wait(slash(slash(state, "p1"), "p2"), 1, seed);
      const b = wait(slash(slash(state, "p2"), "p1"), 1, seed);
      expect(a.slicedBy).not.toBeNull();
      expect(b.slicedBy).toBe(a.slicedBy);
      expect(a.scores.p1 + a.scores.p2).toBe(1);
      winners.add(a.slicedBy);
    }
    expect([...winners].sort()).toEqual(["p1", "p2"]);
  });
});

describe("110 fruit slash: false taps", () => {
  it("costs a point on a decoy and locks the seat for 0.5 s, while the other keeps playing", () => {
    const state = { ...showing(DECOY), scores: { p1: 3, p2: 0 } };
    const wrong = slash(state, "p1");
    expect(wrong.scores).toEqual({ p1: 2, p2: 0 });
    expect(wrong.locks.p1).toBe(LOCKOUT_TICKS);
    expect(wrong.faults).toEqual({ p1: 1, p2: 0 });
    expect(wrong.phase).toBe("icon");
    expect(core.isLegal(wrong, "p1", { type: "slash" })).toBe(false);
    expect(core.isLegal(wrong, "p2", { type: "slash" })).toBe(true);
    expect(wait(wrong, LOCKOUT_TICKS - 1).locks.p1).toBe(1);
    expect(core.isLegal(wait(wrong, LOCKOUT_TICKS), "p1", { type: "slash" })).toBe(true);
    expect(view(wrong, "p1").lock).toBe(LOCKOUT_TICKS);
    expect(view(wrong, "p2").lock).toBe(0);
  });

  it("costs a point on a blank gap, and never goes below zero", () => {
    const gap = fresh();
    const first = slash(gap, "p1");
    expect(first.scores.p1).toBe(0);
    expect(first.locks.p1).toBe(LOCKOUT_TICKS);
    const withPoints = { ...gap, scores: { p1: 0, p2: 4 } };
    expect(slash(withPoints, "p2").scores.p2).toBe(3);
  });

  it("lets a locked-out fruit slip past to the other seat", () => {
    const state = showing(FRUIT);
    const locked = { ...state, locks: { p1: 10, p2: 0 } };
    expect(core.isLegal(locked, "p1", { type: "slash" })).toBe(false);
    expect(cut(locked, "p2").scores.p2).toBe(1);
  });
});

describe("110 fruit slash: win", () => {
  it("is won by the first seat to 10, then nothing moves", () => {
    const state = { ...showing(FRUIT), scores: { p1: POINTS_TO_WIN - 1, p2: POINTS_TO_WIN - 1 } };
    const won = cut(state, "p2");
    expect(won.winner).toBe("p2");
    expect(core.outcome(won)).toEqual({ winner: "p2" });
    expect(core.actor(won)).toBeNull();
    expect(core.isLegal(won, "p1", { type: "slash" })).toBe(false);
    expect(step(won, makeRng(1))).toBe(won);
    expect(core.score?.(won)).toEqual({ p1: 9, p2: 10 });
  });
});

describe("110 fruit slash: illegal inputs", () => {
  const state = fresh();
  it.each([
    ["another action type", { type: "tap" }],
    ["no action", null],
    ["an empty action", {}],
  ])("refuses %s", (_name, action) => {
    expect(isLegal(state, "p1", action as never)).toBe(false);
    expect(() => apply(state, "p1", action as never)).toThrow(/110-fruit-slash/);
  });

  it("refuses an unknown seat and a tap from a locked seat", () => {
    expect(isLegal(state, "p3" as never, { type: "slash" })).toBe(false);
    const locked = slash(state, "p1");
    expect(() => apply(locked, "p1", { type: "slash" })).toThrow(/cannot slash/);
  });
});

describe("110 fruit slash: views and determinism", () => {
  it("shows the icon and its age while it shows, but not the next gap or icon", () => {
    const seeing = view(showing(FRUIT, 12), "p1");
    expect(seeing).toMatchObject({ phase: "icon", icon: FRUIT, iconAge: 12, shown: 1, you: "p1" });
    expect(Object.keys(seeing).sort()).toEqual(
      [
        "faults",
        "icon",
        "iconAge",
        "lock",
        "phase",
        "scores",
        "shown",
        "slicedBy",
        "tick",
        "winner",
        "you",
      ].sort(),
    );
    const gap = view(fresh(), "p2");
    expect(gap).toMatchObject({ phase: "gap", icon: null, iconAge: null });
    expect(JSON.stringify(gap)).not.toContain("gapLength");
  });

  it("gives the same stream for the same seed", () => {
    const play = () => {
      let state = fresh(7);
      const log: string[] = [];
      for (let i = 0; i < 1200; i += 1) {
        state = wait(state, 1, 40 + i);
        if (state.phase === "icon" && state.age === 0)
          log.push(`${state.tick}:${state.icon?.name}`);
        if (i % 97 === 0) state = slash(state, i % 2 === 0 ? "p1" : "p2");
      }
      return { state, log };
    };
    expect(play()).toEqual(play());
    expect(toIcon(fresh(4))).toEqual(toIcon(fresh(4)));
  });
});
