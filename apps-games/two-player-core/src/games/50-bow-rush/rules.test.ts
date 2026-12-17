import { describe, expect, it } from "vitest";
import { createMatchRunner } from "../../match/runner";
import {
  ARROW_STEP,
  FIZZLE_STEPS,
  GUARD_STEPS,
  LANE_WIDTH,
  LOAD_STEPS,
  RELOAD_STEPS,
  RESPAWN_STEPS,
  ROWS,
  TUNING,
} from "./constants";
import {
  aimLaneAt,
  fresh,
  makeRng,
  nearGuard,
  patchLane,
  play,
  settle,
  shoot,
  stepsToRow,
  wait,
} from "./helpers.testkit";
import { core, isLegalBow } from "./index";

const row = (state: ReturnType<typeof fresh>, seat: "p1" | "p2", index: number) => {
  const disc = state.lanes[seat].discs[index];
  if (!disc) throw new Error("no disc");
  return disc;
};

describe("50 bow rush: setup", () => {
  it("builds two identical lanes from the round seed, three rows each", () => {
    const state = fresh(7);
    expect(state.lanes.p1.discs).toHaveLength(3);
    expect(state.lanes.p1.discs).toEqual(state.lanes.p2.discs);
    expect(state.goal).toBe(TUNING.targetGoal);
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
  });

  it("is deterministic and differs between seeds", () => {
    expect(fresh(3)).toEqual(fresh(3));
    expect(fresh(3).schedule).not.toBe(fresh(4).schedule);
  });

  it("takes a target goal option and falls back for a bad one", () => {
    expect(fresh(1, { targetGoal: 5 }).goal).toBe(5);
    expect(fresh(1, { targetGoal: 0 }).goal).toBe(TUNING.targetGoal);
    expect(fresh(1, { targetGoal: 2.5 }).goal).toBe(TUNING.targetGoal);
    expect(fresh(1, { targetGoal: "9" }).goal).toBe(TUNING.targetGoal);
  });

  it("drifts discs at their row speed and bounces them between the lane edges", () => {
    let state = patchLane(fresh(1), "p1", {
      discs: [
        { row: 0, x: 26, dir: -1, alive: true, respawnAt: 0, spawns: 0 },
        ...fresh(1).lanes.p1.discs.slice(1),
      ],
    });
    state = wait(state, 1);
    expect(row(state, "p1", 0).dir).toBe(1);
    expect(row(state, "p1", 0).x).toBe(26);
    state = wait(state, 60);
    expect(row(state, "p1", 0).x).toBeCloseTo(26 + 60, 5);
    state = patchLane(state, "p1", {
      discs: [
        { row: 0, x: LANE_WIDTH - 26, dir: 1, alive: true, respawnAt: 0, spawns: 0 },
        ...state.lanes.p1.discs.slice(1),
      ],
    });
    state = wait(state, 1);
    expect(row(state, "p1", 0).dir).toBe(-1);
    expect(row(state, "p1", 0).x).toBe(LANE_WIDTH - 26);
  });
});

describe("50 bow rush: drawing and firing", () => {
  it("fires only after the 0.30 s draw and moves the bow with the finger", () => {
    let state = play(fresh(), "p1", { type: "draw", x: 120 });
    expect(state.lanes.p1.bowX).toBe(120);
    expect(core.view(state, "p1").drawing).toBe(true);
    state = wait(state, LOAD_STEPS - 1);
    expect(core.view(state, "p1").loaded).toBe(false);
    expect(core.view(state, "p1").drawSteps).toBe(LOAD_STEPS - 1);
    state = wait(state, 1);
    expect(core.view(state, "p1").loaded).toBe(true);
    state = play(state, "p1", { type: "release" });
    expect(state.lanes.p1.arrow).toEqual({ x: 120, flown: 0 });
    expect(state.lanes.p1.drawStart).toBeNull();
    expect(state.lanes.p1.shots).toBe(1);
    // the other seat's lane is untouched
    expect(state.lanes.p2.arrow).toBeNull();
  });

  it("keeps the draw timer from the first draw, however many moves follow", () => {
    let state = play(fresh(), "p1", { type: "draw", x: 50 });
    state = wait(state, 10);
    state = play(state, "p1", { type: "draw", x: 300 });
    state = wait(state, LOAD_STEPS - 10);
    expect(core.view(state, "p1").loaded).toBe(true);
    expect(play(state, "p1", { type: "release" }).lanes.p1.arrow?.x).toBe(300);
  });

  it("clamps a draw outside the lane to the lane edge", () => {
    expect(play(fresh(), "p1", { type: "draw", x: -40 }).lanes.p1.bowX).toBe(0);
    expect(play(fresh(), "p1", { type: "draw", x: 900 }).lanes.p1.bowX).toBe(LANE_WIDTH);
  });

  it("fizzles when released early: no arrow and a 0.3 s lockout that delays the next draw", () => {
    let state = play(fresh(), "p1", { type: "draw", x: 100 });
    state = wait(state, LOAD_STEPS - 1);
    state = play(state, "p1", { type: "release" });
    expect(state.lanes.p1.arrow).toBeNull();
    expect(state.lanes.p1.shots).toBe(1);
    expect(core.view(state, "p1").locked).toBe(true);
    // pressing again inside the lockout: the draw only starts when the lockout ends
    state = play(state, "p1", { type: "draw", x: 100 });
    expect(state.lanes.p1.drawStart).toBe(state.tick + FIZZLE_STEPS);
    expect(core.view(state, "p1").drawSteps).toBe(0);
    state = wait(state, FIZZLE_STEPS + LOAD_STEPS - 1);
    expect(core.view(state, "p1").loaded).toBe(false);
    state = wait(state, 1);
    expect(core.view(state, "p1").loaded).toBe(true);
  });

  it("drops the draw on cancel with no lockout", () => {
    let state = play(fresh(), "p1", { type: "draw", x: 100 });
    state = play(state, "p1", { type: "cancel" });
    expect(state.lanes.p1.drawStart).toBeNull();
    expect(core.view(state, "p1").locked).toBe(false);
    expect(state.lanes.p1.shots).toBe(0);
  });

  it("allows one arrow at a time and a 0.25 s reload after it is gone", () => {
    let state = aimLaneAt(fresh(), "p1", 0, 10);
    state = shoot(state, "p1", 300);
    expect(state.lanes.p1.arrow).not.toBeNull();
    // a second draw can start while the arrow flies, but a release then fizzles
    state = play(state, "p1", { type: "draw", x: 300 });
    state = wait(state, 2);
    const early = play(state, "p1", { type: "release" });
    expect(early.lanes.p1.arrow?.flown).toBe(state.lanes.p1.arrow?.flown);
    expect(early.lanes.p1.shots).toBe(state.lanes.p1.shots + 1);
    expect(core.view(early, "p1").locked).toBe(true);
    // let the arrow go, then the bow is not loaded until the reload ends
    let next = settle(state, "p1");
    expect(next.lanes.p1.readyAt).toBe(next.tick + RELOAD_STEPS);
    expect(core.view(next, "p1").loaded).toBe(false);
    next = wait(next, RELOAD_STEPS);
    expect(core.view(next, "p1").loaded).toBe(true);
  });
});

describe("50 bow rush: hits", () => {
  it.each([0, 1, 2])("hits the disc in row %s when the arrow meets it", (index) => {
    const spec = ROWS[index];
    if (!spec) throw new Error("row");
    let state = aimLaneAt(fresh(), "p1", index, 200);
    state = shoot(state, "p1", 200);
    state = settle(state, "p1");
    expect(state.lanes.p1.targets).toBe(spec.value);
    expect(state.lanes.p1.hits).toBe(1);
    expect(row(state, "p1", index).alive).toBe(false);
    expect(state.lanes.p1.arrow).toBeNull();
    // the other lane keeps its discs
    expect(state.lanes.p2.targets).toBe(0);
  });

  it("counts a gold disc as two targets", () => {
    let state = aimLaneAt(fresh(), "p1", 2, 200);
    state = settle(shoot(state, "p1", 200), "p1");
    expect(core.score?.(state)).toEqual({ p1: 2, p2: 0 });
  });

  it("hits within the disc radius plus 4 and misses just outside", () => {
    const spec = ROWS[0];
    if (!spec) throw new Error("row");
    const reach = spec.radius + 4;
    const aimed = aimLaneAt(fresh(), "p1", 0, 200);
    const inside = settle(shoot(aimed, "p1", 200 + reach - 0.01), "p1");
    expect(inside.lanes.p1.targets).toBe(1);
    const outside = settle(shoot(aimed, "p1", 200 + reach + 0.01), "p1");
    expect(outside.lanes.p1.targets).toBe(0);
    expect(outside.lanes.p1.arrow).toBeNull();
    expect(outside.lanes.p1.readyAt).toBe(outside.tick + RELOAD_STEPS);
  });

  it("lets the arrow pass a missed row and hit a higher one", () => {
    let state = aimLaneAt(fresh(), "p1", 1, 200);
    const lanes = state.lanes.p1.discs.map((disc) =>
      disc.row === 0 ? { ...disc, alive: false, respawnAt: 1_000_000 } : disc,
    );
    state = patchLane(state, "p1", { discs: lanes });
    state = settle(shoot(state, "p1", 200), "p1");
    expect(state.lanes.p1.targets).toBe(1);
    expect(row(state, "p1", 1).alive).toBe(false);
  });

  it("brings a popped disc back at a lane edge after 0.5 s, on the shared schedule", () => {
    let state = aimLaneAt(fresh(5), "p1", 0, 200);
    state = settle(shoot(state, "p1", 200), "p1");
    const popped = row(state, "p1", 0);
    expect(popped.alive).toBe(false);
    expect(popped.respawnAt).toBeGreaterThan(state.tick - 40);
    const target = popped.respawnAt;
    state = wait(state, target - state.tick - 1);
    expect(row(state, "p1", 0).alive).toBe(false);
    state = wait(state, 1);
    const back = row(state, "p1", 0);
    expect(back.alive).toBe(true);
    expect(back.spawns).toBe(1);
    expect([26, LANE_WIDTH - 26]).toContain(back.x);
    expect(back.dir).toBe(back.x === 26 ? 1 : -1);
    expect(RESPAWN_STEPS).toBe(30);
    // the same pop in the other lane returns the same disc
    let other = aimLaneAt(fresh(5), "p2", 0, 200);
    other = settle(shoot(other, "p2", 200), "p2");
    other = wait(other, row(other, "p2", 0).respawnAt - other.tick);
    expect(row(other, "p2", 0).x).toBe(back.x);
  });

  it("flies an arrow 15 points a step and removes it past the top row", () => {
    let state = aimLaneAt(fresh(), "p1", 0, 10);
    state = shoot(state, "p1", 380);
    state = wait(state, 3);
    expect(state.lanes.p1.arrow?.flown).toBeCloseTo(3 * ARROW_STEP, 9);
    state = settle(state, "p1");
    expect(stepsToRow(2)).toBe(Math.ceil(280 / ARROW_STEP));
    expect(state.lanes.p1.targets).toBe(0);
  });
});

describe("50 bow rush: input checks", () => {
  const state = fresh();

  it("rejects non-finite positions, unknown types and malformed actions", () => {
    expect(isLegalBow(state, "p1", { type: "draw", x: Number.NaN })).toBe(false);
    expect(isLegalBow(state, "p1", { type: "draw", x: Number.POSITIVE_INFINITY })).toBe(false);
    expect(isLegalBow(state, "p1", { type: "draw" } as never)).toBe(false);
    expect(isLegalBow(state, "p1", { type: "volley" } as never)).toBe(false);
    expect(isLegalBow(state, "p1", null as never)).toBe(false);
    expect(isLegalBow(state, "p1", "release" as never)).toBe(false);
  });

  it("rejects release and cancel when no draw is in progress", () => {
    expect(core.isLegal(state, "p1", { type: "release" })).toBe(false);
    expect(core.isLegal(state, "p2", { type: "cancel" })).toBe(false);
    const drawing = play(state, "p1", { type: "draw", x: 5 });
    expect(core.isLegal(drawing, "p1", { type: "release" })).toBe(true);
    expect(core.isLegal(drawing, "p2", { type: "release" })).toBe(false);
  });

  it("throws a clear error when an illegal action is applied", () => {
    expect(() => play(state, "p1", { type: "release" })).toThrow(/bow rush: p1 cannot play/);
  });

  it("does not change the state it is given", () => {
    const before = JSON.stringify(state);
    play(state, "p1", { type: "draw", x: 60 });
    wait(state, 5);
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe("50 bow rush: winning", () => {
  it("wins at the goal; a gold hit can jump past it", () => {
    let state = fresh(2, { targetGoal: 2 });
    state = aimLaneAt(state, "p1", 0, 200);
    state = settle(shoot(state, "p1", 200), "p1");
    expect(core.outcome(state)).toBeNull();
    state = aimLaneAt(state, "p1", 1, 150);
    state = settle(shoot(state, "p1", 150), "p1");
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(core.actor(state)).toBeNull();
    // nothing moves after the win
    expect(wait(state, 20)).toBe(state);
    expect(core.isLegal(state, "p2", { type: "draw", x: 4 })).toBe(false);
  });

  it("gives a same-step tie to the seat that moves first this round", () => {
    const tie = (firstSeat: "p1" | "p2") => {
      let state = core.init({
        seed: 4,
        options: { targetGoal: 1 },
        rng: makeRng(4),
        firstSeat,
        mode: "friend",
        level: null,
      });
      state = aimLaneAt(aimLaneAt(state, "p1", 0, 200), "p2", 0, 200);
      state = play(play(state, "p1", { type: "draw", x: 200 }), "p2", { type: "draw", x: 200 });
      state = wait(state, LOAD_STEPS);
      state = play(play(state, "p1", { type: "release" }), "p2", { type: "release" });
      return settle(state, "p1");
    };
    expect(tie("p1").winner).toBe("p1");
    expect(tie("p2").winner).toBe("p2");
  });

  it("gives the leader the win at the 120 s guard", () => {
    let state = patchLane(nearGuard(fresh()), "p2", { targets: 9 });
    state = patchLane(state, "p1", { targets: 12 });
    expect(core.outcome(state)).toBeNull();
    state = wait(state, 1);
    expect(state.tick).toBe(GUARD_STEPS);
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    const other = wait(
      patchLane(patchLane(nearGuard(fresh()), "p1", { targets: 3 }), "p2", { targets: 4 }),
      1,
    );
    expect(other.winner).toBe("p2");
  });

  it("plays sudden death on equal counts: the next target wins", () => {
    let state = patchLane(patchLane(nearGuard(fresh()), "p1", { targets: 20 }), "p2", {
      targets: 20,
    });
    state = wait(state, 40);
    expect(core.outcome(state)).toBeNull();
    state = aimLaneAt(state, "p2", 0, 200);
    state = settle(shoot(state, "p2", 200), "p2");
    expect(core.outcome(state)).toEqual({ winner: "p2" });
    expect(state.lanes.p2.targets).toBe(21);
  });
});

describe("50 bow rush: view", () => {
  it("shows a seat its own lane and both counts, nothing of the other lane", () => {
    let state = patchLane(fresh(), "p2", { targets: 7, bowX: 33 });
    state = patchLane(state, "p1", { targets: 4 });
    const view = core.view(state, "p1");
    expect(view.targets).toEqual({ p1: 4, p2: 7 });
    expect(view.bowX).toBe(state.lanes.p1.bowX);
    expect(view.discs).toBe(state.lanes.p1.discs);
    expect(core.view(state, "p2").bowX).toBe(33);
    expect(view.you).toBe("p1");
    expect(view.goal).toBe(TUNING.targetGoal);
  });
});

describe("50 bow rush: through the match runner", () => {
  it("plays one round to the goal and ends the match on the first win", () => {
    const runner = createMatchRunner({
      core,
      seed: 6,
      mode: "friend",
      makeRng,
      gameOptions: { targetGoal: 1 },
    });
    runner.begin();
    let guard = 0;
    while (runner.state().match.phase !== "match-end" && guard < 20_000) {
      guard += 1;
      const game = runner.state().game;
      if (runner.state().match.phase === "playing" && game) {
        // p1 shoots at whichever disc is nearest, at the point it is now: the odd hit is enough
        const view = runner.view("p1");
        const disc = view?.discs.find((d) => d.alive);
        if (view && !view.drawing && disc) runner.submit("p1", { type: "draw", x: disc.x });
        else if (view?.loaded) runner.submit("p1", { type: "release" });
      }
      runner.tick();
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.round).toBe(1);
    expect(match.winner).not.toBeNull();
  });
});
