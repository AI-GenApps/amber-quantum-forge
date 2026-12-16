import { describe, expect, it } from "vitest";
import {
  AIM_TICKS,
  CUP_IN,
  CUP_RIM,
  DRIFT,
  FLIGHT_TICKS,
  MAX_PAIRS,
  MIN_SPEED,
  SUDDEN_PAIRS,
} from "./constants";
import {
  clearOne,
  finishBeat,
  fresh,
  letTimerRun,
  missOne,
  play,
  scripted,
  throwAt,
  wait,
  withCups,
} from "./helpers.testkit";
import { core } from "./index";
import { lastCup, rerack, startCups } from "./layout";
import {
  hopPoint,
  isSwipe,
  judgeLanding,
  landingPoint,
  nearestCup,
  onTable,
  swipeToLand,
  throwDistance,
} from "./toss";
import type { CupAction } from "./types";

const swipe = (dx: number, dy: number, speed: number): CupAction => ({
  type: "swipe",
  dx,
  dy,
  speed,
});

describe("cup toss: layout", () => {
  it("racks six cups in rows of 1, 2 and 3, 98 to 126 units from the thrower", () => {
    const cups = startCups();
    expect(cups).toHaveLength(6);
    expect(cups.filter((c) => c.y === 62)).toHaveLength(1);
    expect(cups.filter((c) => c.y === 48)).toHaveLength(2);
    expect(cups.filter((c) => c.y === 34)).toHaveLength(3);
    const back = cups.filter((c) => c.y === 34).map((c) => c.x);
    expect((back[1] ?? 0) - (back[0] ?? 0)).toBeCloseTo(10.4);
    expect(new Set(cups.map((c) => 160 - c.y))).toEqual(new Set([98, 112, 126]));
  });

  it("re-racks at 3 cups into a tight triangle and at 1 cup to the far centre", () => {
    const three = rerack(startCups().slice(0, 3));
    expect(three.map((c) => c.id)).toEqual([0, 1, 2]);
    expect(
      Math.hypot((three[1]?.x ?? 0) - (three[0]?.x ?? 0), (three[1]?.y ?? 0) - (three[0]?.y ?? 0)),
    ).toBeLessThan(11);
    expect(rerack(startCups().slice(0, 1))).toEqual([lastCup(0)]);
    expect(rerack(startCups().slice(0, 4))).toEqual(startCups().slice(0, 4));
  });
});

describe("cup toss: the swipe", () => {
  it("lands a straight swipe straight, with distance a pure function of speed", () => {
    expect(landingPoint(swipe(0, -100, 700))).toEqual({ x: 50, y: 160 - throwDistance(700) });
    expect(throwDistance(0)).toBe(30);
    expect(throwDistance(1400)).toBe(135);
    expect(throwDistance(5000)).toBe(135);
    const right = landingPoint(swipe(50, -50, 1400));
    expect(right.x).toBeCloseTo(50 + Math.SQRT1_2 * DRIFT * 135, 2);
    expect(landingPoint(swipe(-50, -50, 1400)).x).toBeLessThan(50);
  });

  it("swipeToLand is the inverse of landingPoint", () => {
    for (const [x, y] of [
      [50, 62],
      [44.8, 48],
      [60.4, 34],
      [30, 100],
    ] as const) {
      const point = landingPoint(swipeToLand({ x, y }));
      expect(point.x).toBeCloseTo(x, 4);
      expect(point.y).toBeCloseTo(y, 4);
    }
    expect(isSwipe(swipeToLand({ x: 50, y: 150 }))).toBe(true);
  });

  it("rejects short, slow, downward, malformed and non-finite swipes", () => {
    expect(isSwipe(swipe(0, -23, 800))).toBe(false);
    expect(isSwipe(swipe(0, -24, 800))).toBe(true);
    expect(isSwipe(swipe(0, -60, MIN_SPEED - 1))).toBe(false);
    expect(isSwipe(swipe(0, -60, MIN_SPEED))).toBe(true);
    expect(isSwipe(swipe(0, 60, 800))).toBe(false);
    expect(isSwipe(swipe(Number.NaN, -60, 800))).toBe(false);
    expect(isSwipe(swipe(0, -60, Number.POSITIVE_INFINITY))).toBe(false);
    expect(isSwipe(null)).toBe(false);
    expect(isSwipe("swipe")).toBe(false);
    expect(isSwipe({ type: "tap", dx: 0, dy: -50, speed: 900 })).toBe(false);
  });

  it("knows the table edges and the nearest cup", () => {
    expect(onTable({ x: 0, y: 0 })).toBe(true);
    expect(onTable({ x: 100.1, y: 50 })).toBe(false);
    expect(onTable({ x: 50, y: -1 })).toBe(false);
    expect(nearestCup([], { x: 1, y: 1 })).toBeNull();
    expect(nearestCup(startCups(), { x: 50, y: 60 })?.cup.id).toBe(0);
    expect(hopPoint({ x: 3, y: 50 })).toEqual({ x: 3, y: 38 });
  });
});

describe("cup toss: landing", () => {
  const cups = startCups();
  const rng = scripted(0.25);

  it("drops a ball inside 4.0 units of the nearest cup, and not outside", () => {
    expect(judgeLanding(cups, { x: 50, y: 62 + CUP_IN }, rng)).toMatchObject({ kind: "splash" });
    expect(judgeLanding(cups, { x: 50, y: 62 + CUP_IN }, rng).cup?.id).toBe(0);
    expect(judgeLanding(cups, { x: 50, y: 62 + CUP_IN + 0.1 }, rng).kind).not.toBe("splash");
  });

  it("deflects a rim hit by 6 units in a rolled direction and tests again", () => {
    const point = { x: 50, y: 62 + 5 };
    // angle 0.5 turns: pushes the ball 6 units to the left on x? no: cos(pi) = -1, so x - 6
    const left = judgeLanding(cups, point, scripted(0.5));
    expect(left.kind).toBe("rim-out");
    // push straight back at the cup centre: angle 3/4 turn points up (y - 6): lands on the cup
    const back = judgeLanding(cups, point, scripted(0.75));
    expect(back).toMatchObject({ kind: "rim-in" });
    expect(back.cup?.id).toBe(0);
    expect(judgeLanding(cups, { x: 50, y: 62 + CUP_RIM + 0.1 }, rng).kind).toBe("table");
  });

  it("calls a landing off the table, and a rim push off the table, a miss", () => {
    expect(judgeLanding(cups, { x: 120, y: 50 }, rng).kind).toBe("off");
    const corner = [{ id: 0, x: 3, y: 3 }];
    expect(judgeLanding(corner, { x: 3, y: 3 + 5 }, scripted(0.25)).kind).toBe("rim-out");
    expect(judgeLanding(corner, { x: 3 - 5.5, y: 3 }, scripted(0.5)).kind).toBe("off");
    expect(judgeLanding([], { x: 50, y: 50 }, rng).kind).toBe("table");
  });
});

describe("cup toss: a turn", () => {
  it("starts with the first seat aiming, two balls each", () => {
    const state = fresh(1, "p2");
    expect(core.actor(state)).toBe("p2");
    expect(state.ballsLeft).toBe(2);
    expect(core.score?.(state)).toEqual({ p1: 6, p2: 6 });
    expect(core.outcome(state)).toBeNull();
  });

  it("refuses the other seat, a bad swipe, and a throw during the beat", () => {
    const state = fresh();
    expect(core.isLegal(state, "p2", swipeToLand({ x: 50, y: 62 }))).toBe(false);
    expect(core.isLegal(state, "p1", swipe(0, -10, 900))).toBe(false);
    expect(core.isLegal(state, "p1", swipeToLand({ x: 50, y: 62 }))).toBe(true);
    const thrown = throwAt(state, 50, 62);
    expect(core.actor(thrown)).toBeNull();
    expect(core.isLegal(thrown, "p1", swipeToLand({ x: 50, y: 62 }))).toBe(false);
  });

  it("does not change the state it is given", () => {
    const state = fresh();
    const copy = structuredClone(state);
    throwAt(state, 50, 62);
    wait(state, 10);
    expect(state).toEqual(copy);
  });

  it("removes the cup a ball drops in and records the mark", () => {
    const state = throwAt(fresh(), 50, 62);
    expect(state.cups.p1).toHaveLength(5);
    expect(state.cups.p2).toHaveLength(6);
    expect(state.last).toMatchObject({ seat: "p1", kind: "splash", cup: 0 });
    expect(state.thrown.p1).toBe(1);
  });

  it("throws ball 2, then passes the turn after the beats", () => {
    let state = missOne(fresh());
    expect(core.actor(state)).toBe("p1");
    expect(state.ballsLeft).toBe(1);
    state = missOne(state);
    expect(core.actor(state)).toBe("p2");
    expect(state.ballsLeft).toBe(2);
    expect(state.cups.p1).toHaveLength(6);
  });

  it("loses the ball when 8 seconds pass with no swipe", () => {
    const aiming = wait(fresh(), AIM_TICKS - 1);
    expect(core.actor(aiming)).toBe("p1");
    const lost = wait(aiming, 1);
    expect(lost.last?.kind).toBe("lost");
    expect(lost.thrown.p1).toBe(1);
    expect(core.actor(lost)).toBeNull();
    expect(finishBeat(lost).ballsLeft).toBe(1);
    expect(letTimerRun(fresh()).phase).toBe("flight");
  });

  it("holds the beat for 1.2 seconds", () => {
    const thrown = throwAt(fresh(), 5, 150);
    expect(wait(thrown, FLIGHT_TICKS - 1).phase).toBe("flight");
    expect(wait(thrown, FLIGHT_TICKS).phase).toBe("aim");
  });

  it("re-racks the remaining cups as the count reaches 3 and 1", () => {
    let state = clearOne(clearOne(fresh()));
    expect(state.cups.p1).toHaveLength(4);
    state = missOne(missOne(state));
    state = clearOne(state);
    expect(state.cups.p1.map((c) => c.y)).toEqual([58, 49, 49]);
    state = missOne(clearOne(state));
    state = missOne(missOne(state));
    state = clearOne(state);
    expect(state.cups.p1).toHaveLength(1);
    expect(state.cups.p1[0]).toMatchObject({ x: 50, y: 40 });
  });

  it("gives seat 2 the first turn when seat 2 starts", () => {
    const state = missOne(missOne(fresh(1, "p2")));
    expect(core.actor(state)).toBe("p1");
  });

  it("skips the second ball of a seat that has no cups left", () => {
    const state = withCups(fresh(), "p1", [{ id: 0, x: 50, y: 40 }]);
    const after = clearOne(state);
    expect(after.cups.p1).toHaveLength(0);
    expect(core.actor(after)).toBe("p2");
  });
});

/** Plays pairs where seat 1 and seat 2 miss, until a state is reached. */
const pair = (state: ReturnType<typeof fresh>) => missOne(missOne(missOne(missOne(state))));

describe("cup toss: winning and drawing", () => {
  const one = [{ id: 0, x: 50, y: 40 }];

  it("gives the win to the first seat that clears while the other does not", () => {
    const start = withCups(fresh(), "p1", one);
    const state = missOne(missOne(clearOne(start)));
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(core.actor(state)).toBeNull();
    expect(core.isLegal(state, "p1", swipeToLand({ x: 50, y: 62 }))).toBe(false);
    expect(wait(state, 100)).toEqual(state);
  });

  it("lets the second seat answer: it wins when only it clears", () => {
    let state = withCups(withCups(fresh(), "p1", [...startCups().slice(0, 4)]), "p2", one);
    state = missOne(missOne(state));
    state = clearOne(state);
    expect(core.outcome(state)).toEqual({ winner: "p2" });
  });

  it("plays a one-cup tie-break pair when both clear in the same pair", () => {
    let state = withCups(withCups(fresh(), "p1", one), "p2", one);
    state = clearOne(clearOne(state));
    expect(core.outcome(state)).toBeNull();
    expect(state.sudden).toBe(1);
    expect(state.cups.p1).toHaveLength(1);
    expect(state.cups.p2).toHaveLength(1);
    expect(core.actor(state)).toBe("p1");
    // seat 1 misses twice, seat 2 clears: seat 2 wins
    state = clearOne(missOne(missOne(state)));
    expect(core.outcome(state)).toEqual({ winner: "p2" });
  });

  it("draws after three tie-break pairs with both seats clearing or missing", () => {
    let state = withCups(withCups(fresh(), "p1", one), "p2", one);
    state = clearOne(clearOne(state));
    expect(state.sudden).toBe(1);
    state = clearOne(clearOne(state));
    expect(state.sudden).toBe(2);
    state = pair(state);
    expect(state.sudden).toBe(SUDDEN_PAIRS);
    expect(core.outcome(state)).toBeNull();
    state = pair(state);
    expect(core.outcome(state)).toEqual({ winner: "draw" });
  });

  it("draws when both clear again in the last tie-break pair", () => {
    let state = withCups(withCups(fresh(), "p1", one), "p2", one);
    for (let i = 0; i < 6; i += 1) state = clearOne(state);
    expect(state.sudden).toBe(SUDDEN_PAIRS);
    state = clearOne(clearOne(state));
    expect(core.outcome(state)).toEqual({ winner: "draw" });
  });

  it("decides on cups left after the pair limit: fewer wins, equal draws", () => {
    const mid = (p1: number, p2: number) => {
      let state = withCups(
        withCups(fresh(), "p1", startCups().slice(0, p1)),
        "p2",
        startCups().slice(0, p2),
      );
      for (let i = 0; i < MAX_PAIRS - 1; i += 1) state = pair(state);
      expect(core.outcome(state)).toBeNull();
      return pair(state);
    };
    expect(core.outcome(mid(5, 6))).toEqual({ winner: "p1" });
    expect(core.outcome(mid(6, 4))).toEqual({ winner: "p2" });
    expect(core.outcome(mid(5, 5))).toEqual({ winner: "draw" });
  });

  it("works the same when seat 2 starts: seat 2 is the first seat of each pair", () => {
    const start = withCups(fresh(1, "p2"), "p2", one);
    const state = missOne(missOne(clearOne(start)));
    expect(core.outcome(state)).toEqual({ winner: "p2" });
  });
});

describe("cup toss: view and determinism", () => {
  it("shows both cup rows (public), the thrower and the last mark", () => {
    const state = throwAt(fresh(), 50, 62);
    const view = core.view(state, "p2");
    expect(view.you).toBe("p2");
    expect(view.yourTurn).toBe(false);
    expect(view.thrower).toBe("p1");
    expect(view.cupsLeft).toEqual({ p1: 5, p2: 6 });
    expect(view.last?.kind).toBe("splash");
    expect(view.aimAge).toBe(0);
    expect(core.view(fresh(), "p1")).toMatchObject({
      yourTurn: true,
      pair: 1,
      sudden: 0,
      ballsLeft: 2,
    });
    expect(core.view(wait(fresh(), 7), "p1").aimAge).toBe(7);
  });

  it("gives the same match for the same seed and inputs", () => {
    const run = () => {
      let state = fresh(4);
      for (const y of [62, 70, 48, 55])
        state = finishBeat(play(state, state.turn, swipeToLand({ x: 47, y }), 3));
      return state;
    };
    expect(run()).toEqual(run());
  });
});
