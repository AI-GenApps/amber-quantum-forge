import { describe, expect, it } from "vitest";
import { chop, dodge, fell, fresh, wait, withTree } from "./helpers.testkit";
import { core, metadata } from "./index";
import { applyChop, safeSide } from "./rules";
import { CHOP_GAP, ROUND_CAP, STUN_STEPS, TREE_SEGMENTS } from "./types";

describe("57 timber tap: metadata and setup", () => {
  it("exports the id, kind and catalog metadata", () => {
    expect(core.id).toBe("57-timber-tap");
    expect(core.kind).toBe("realtime");
    expect(core.step).toBeDefined();
    expect(core.bot).toBeDefined();
    expect(metadata).toEqual({
      id: 57,
      slug: "timber-tap",
      name: "Timber Tap",
      arch: "RT",
      minTouchPoints: 4,
      hasBot: true,
    });
  });

  it("uses the default match: first to 3 rounds, at most 5", () => {
    expect(core.match).toEqual({});
  });

  it("deals both seats the same tree of 25 segments, with a bare bottom", () => {
    const state = fresh(7);
    expect(state.trees.p1).toHaveLength(TREE_SEGMENTS);
    expect(state.trees.p1).toEqual(state.trees.p2);
    expect(state.trees.p1[0]).toBe("none");
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
  });

  it("is deterministic: the same seed gives the same tree, another seed another one", () => {
    expect(fresh(3)).toEqual(fresh(3));
    expect(fresh(3).trees.p1).not.toEqual(fresh(4).trees.p1);
  });
});

describe("57 timber tap: chopping", () => {
  it("moves the woodcutter to the tapped side and counts the chop", () => {
    const state = chop(withTree([]), "p1", "right");
    expect(state.chopped).toEqual({ p1: 1, p2: 0 });
    expect(state.side.p1).toBe("right");
    expect(state.side.p2).toBe("left");
    expect(state.stun.p1).toBe(0);
  });

  it("does not change the state it was given", () => {
    const before = withTree(["none", "left"]);
    const copy = structuredClone(before);
    chop(before, "p1", "left");
    expect(before).toEqual(copy);
  });

  it("hits the woodcutter when the segment at head height has a branch on his side", () => {
    const state = chop(withTree(["none", "left"]), "p1", "left");
    expect(state.hits.p1).toBe(1);
    expect(state.stun.p1).toBe(STUN_STEPS);
    expect(state.trees.p1[1]).toBe("none");
    expect(state.trees.p2[1]).toBe("left");
    expect(state.chopped.p1).toBe(1);
    expect(core.view(state, "p1").ready).toBe(false);
  });

  it("is safe when the woodcutter stands on the side without the branch", () => {
    const state = chop(withTree(["none", "left"]), "p1", "right");
    expect(state.hits.p1).toBe(0);
    expect(state.stun.p1).toBe(0);
  });

  it("is hit only when the branch sits on the side stood on, for right branches too", () => {
    expect(chop(withTree(["none", "right"]), "p2", "right").hits.p2).toBe(1);
    expect(chop(withTree(["none", "right"]), "p2", "left").hits.p2).toBe(0);
  });

  it("wears the stun off after one second and then accepts chops again", () => {
    let state = chop(withTree(["none", "left"]), "p1", "left");
    state = wait(state, STUN_STEPS - 1);
    expect(core.isLegal(state, "p1", { type: "chop", side: "right" })).toBe(false);
    state = wait(state, 1);
    expect(state.stun.p1).toBe(0);
    expect(core.isLegal(state, "p1", { type: "chop", side: "right" })).toBe(true);
    // the knocked-off branch is gone: standing left is now fine
    expect(chop(state, "p1", "left").hits.p1).toBe(1);
  });

  it("keeps the knocked-off segment as the next one to chop", () => {
    let state = chop(withTree(["none", "left"]), "p1", "left");
    state = wait(state, STUN_STEPS);
    state = chop(state, "p1", "left");
    expect(state.chopped.p1).toBe(2);
    expect(state.hits.p1).toBe(1);
  });

  it("scores the segments chopped", () => {
    let state = withTree([]);
    state = chop(state, "p1", "left");
    state = wait(state, CHOP_GAP);
    state = chop(state, "p1", "left");
    expect(core.score?.(state)).toEqual({ p1: 2, p2: 0 });
  });
});

describe("57 timber tap: illegal input", () => {
  it("caps chops at one every 4 steps per seat, independent of the other seat", () => {
    let state = chop(withTree([]), "p1", "left");
    expect(core.isLegal(state, "p1", { type: "chop", side: "left" })).toBe(false);
    expect(core.isLegal(state, "p2", { type: "chop", side: "left" })).toBe(true);
    state = wait(state, CHOP_GAP - 1);
    expect(core.isLegal(state, "p1", { type: "chop", side: "left" })).toBe(false);
    state = wait(state, 1);
    expect(core.isLegal(state, "p1", { type: "chop", side: "left" })).toBe(true);
  });

  it("rejects a malformed action", () => {
    const state = fresh();
    for (const bad of [
      { type: "chop", side: "up" },
      { type: "tap" },
      { side: "left" },
      null,
      "chop",
    ]) {
      expect(core.isLegal(state, "p1", bad as never)).toBe(false);
    }
  });

  it("throws a clear error when an illegal chop is applied", () => {
    const state = chop(withTree([]), "p1", "left");
    expect(() => applyChop(state, "p1", { type: "chop", side: "left" })).toThrow(
      "timber tap: p1 cannot chop now",
    );
  });

  it("refuses chops once the round is decided", () => {
    const done = fell(withTree([]), "p1");
    expect(core.isLegal(done, "p2", { type: "chop", side: "left" })).toBe(false);
    expect(core.actor(done)).toBeNull();
  });
});

describe("57 timber tap: winning", () => {
  it("fells the tree on the 25th chop and wins the round", () => {
    const done = fell(withTree([]), "p1");
    expect(done.chopped.p1).toBe(TREE_SEGMENTS);
    expect(core.outcome(done)).toEqual({ winner: "p1" });
  });

  it("lets the other seat win by felling first", () => {
    const state = wait(withTree([]), 40);
    expect(core.outcome(fell(state, "p2"))).toEqual({ winner: "p2" });
  });

  it("gives the round to the first seat that fells when both race", () => {
    let state = withTree([]);
    let guard = 0;
    while (core.outcome(state) === null && guard < 2000) {
      guard += 1;
      for (const seat of ["p2", "p1"] as const) {
        if (
          core.outcome(state) === null &&
          core.isLegal(state, seat, { type: "chop", side: "left" })
        ) {
          state = chop(state, seat, dodge(state, seat));
        }
      }
      state = wait(state, 1);
    }
    // p2 is served first in every step, so it fells first
    expect(core.outcome(state)).toEqual({ winner: "p2" });
  });

  it("makes a stunned seat lose the race to a clean one", () => {
    let hit = withTree(["none", "left"]);
    hit = chop(hit, "p1", "left");
    expect(hit.stun.p1).toBe(STUN_STEPS);
    expect(core.outcome(fell(hit, "p2"))).toEqual({ winner: "p2" });
  });
});

describe("57 timber tap: the 60 s guard", () => {
  const reachGuard = (p1: number, p2: number) => {
    let state = withTree([]);
    let a = 0;
    let b = 0;
    for (let i = 0; i < ROUND_CAP; i += 1) {
      if (a < p1 && core.isLegal(state, "p1", { type: "chop", side: "left" })) {
        state = chop(state, "p1", "left");
        a += 1;
      }
      if (b < p2 && core.isLegal(state, "p2", { type: "chop", side: "left" })) {
        state = chop(state, "p2", "left");
        b += 1;
      }
      state = wait(state, 1);
    }
    return state;
  };

  it("gives the round to the seat with more segments chopped", () => {
    expect(core.outcome(reachGuard(5, 3))).toEqual({ winner: "p1" });
    expect(core.outcome(reachGuard(2, 6))).toEqual({ winner: "p2" });
  });

  it("calls an equal count a drawn round with no point", () => {
    const state = reachGuard(4, 4);
    expect(core.outcome(state)).toEqual({ winner: "draw" });
    expect(core.actor(state)).toBeNull();
  });

  it("stops stepping once decided", () => {
    const done = fell(withTree([]), "p1");
    expect(wait(done, 10)).toEqual(done);
  });
});

describe("57 timber tap: view", () => {
  it("lists the next 6 segments of the seat's own tree and shows both counts", () => {
    let state = withTree(["none", "left", "right", "none", "left", "right", "left"]);
    const view = core.view(state, "p1");
    expect(view.segments).toEqual(["none", "left", "right", "none", "left", "right"]);
    expect(view.chopped).toEqual({ p1: 0, p2: 0 });
    state = chop(state, "p1", "right");
    expect(core.view(state, "p1").segments[0]).toBe("left");
    expect(core.view(state, "p1").chopped.p1).toBe(1);
    expect(core.view(state, "p2").chopped.p1).toBe(1);
    expect(core.view(state, "p2").segments[0]).toBe("none");
    expect(core.view(state, "p1").side).toBe("right");
  });

  it("shows only what is left near the top of the tree", () => {
    const state = { ...withTree([]), chopped: { p1: 22, p2: 0 } };
    expect(core.view(state, "p1").segments).toHaveLength(3);
  });

  it("finds the safe side for a branch", () => {
    expect(safeSide("left")).toBe("right");
    expect(safeSide("right")).toBe("left");
    expect(safeSide("none")).toBeNull();
    expect(safeSide(undefined)).toBeNull();
    expect(dodge(withTree(["none", "right"]), "p1")).toBe("left");
  });
});
