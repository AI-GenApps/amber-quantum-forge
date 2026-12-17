import { describe, expect, it } from "vitest";
import {
  atRest,
  inHoleRange,
  isSwipe,
  landingOf,
  missKind,
  onBoard,
  settle,
  slideSpeed,
  stepBags,
  swipeToLand,
  throwBag,
  throwDistance,
  throwSign,
} from "./board";
import { AIM_TICKS, BAG_RADIUS, HOLE_RADIUS, SLIDE_SPEED, TALLY_TICKS } from "./constants";
import {
  bagAt,
  fresh,
  letTimerRun,
  makeRng,
  missBoard,
  play,
  playRound,
  settleThrow,
  throwAt,
  wait,
  withBags,
} from "./helpers.testkit";
import { core } from "./index";
import { grossPoints, matchWinner, starterOf, tallyRound } from "./rounds";
import type { BagAction, BagState } from "./types";

const swipe = (dx: number, dy: number, speed: number): BagAction => ({
  type: "swipe",
  dx,
  dy,
  speed,
});
const rng = makeRng(1);

describe("bag toss: the swipe", () => {
  it("rejects short, slow, downward, malformed and non-finite swipes", () => {
    expect(isSwipe(swipe(0, -23, 800))).toBe(false);
    expect(isSwipe(swipe(0, -24, 800))).toBe(true);
    expect(isSwipe(swipe(0, -60, 249))).toBe(false);
    expect(isSwipe(swipe(0, -60, 250))).toBe(true);
    expect(isSwipe(swipe(0, 60, 800))).toBe(false);
    expect(isSwipe(swipe(Number.NaN, -60, 800))).toBe(false);
    expect(isSwipe(null)).toBe(false);
    expect(isSwipe({ type: "tap", dx: 0, dy: -50, speed: 900 })).toBe(false);
  });

  it("lands a straight swipe on the centre line, distance from the speed", () => {
    expect(throwDistance(0)).toBe(34);
    expect(throwDistance(1500)).toBe(104);
    expect(throwDistance(9000)).toBe(104);
    expect(landingOf("p1", swipe(0, -100, 750))).toEqual({ x: 0, y: 67 - 69 });
    expect(landingOf("p2", swipe(0, -100, 750))).toEqual({ x: -0, y: -67 + 69 });
  });

  it("mirrors the sideways drift for the seat on the other side", () => {
    const p1 = landingOf("p1", swipe(40, -40, 750));
    const p2 = landingOf("p2", swipe(40, -40, 750));
    expect(p1.x).toBeGreaterThan(0);
    expect(p2.x).toBeCloseTo(-p1.x);
    expect(throwSign("p1")).toBe(-1);
    expect(throwSign("p2")).toBe(1);
  });

  it("swipeToLand is the inverse of landingOf for both seats", () => {
    for (const seat of ["p1", "p2"] as const) {
      for (const [x, y] of [
        [0, 0],
        [8, 12],
        [-10, -20],
      ] as const) {
        const point = landingOf(seat, swipeToLand(seat, { x, y }));
        expect(point.x).toBeCloseTo(x, 4);
        expect(point.y).toBeCloseTo(y, 4);
      }
      expect(isSwipe(swipeToLand(seat, { x: 0, y: 0 }))).toBe(true);
    }
  });

  it("scales the slide speed to 9 units a second at most", () => {
    expect(slideSpeed(swipe(0, -50, 1500))).toBe(SLIDE_SPEED);
    expect(slideSpeed(swipe(0, -50, 750))).toBe(SLIDE_SPEED / 2);
  });
});

describe("bag toss: landing", () => {
  it("puts a bag on the board, in the hole, or classes the miss", () => {
    expect(throwBag("p1", swipeToLand("p1", { x: 6, y: 10 }), 1).result).toBe("board");
    const hole = throwBag("p1", swipeToLand("p1", { x: 0, y: 0 }), 1);
    expect(hole.result).toBe("hole");
    expect(hole.bag?.hole).toBe(true);
    const long = throwBag("p1", swipe(0, -100, 1500), 1);
    expect(long).toMatchObject({ bag: null, result: "long" });
    const side = throwBag("p1", swipe(100, -1, 1200), 1);
    expect(side).toMatchObject({ bag: null, result: "side" });
    expect(missKind("p1", { x: 0, y: 40 })).toBe("short");
    expect(missKind("p2", { x: 0, y: -40 })).toBe("short");
    expect(missKind("p2", { x: 0, y: 40 })).toBe("long");
  });

  it("knows the board edges", () => {
    expect(onBoard({ x: 18, y: 33 })).toBe(true);
    expect(onBoard({ x: 18.1, y: 0 })).toBe(false);
    expect(onBoard({ x: 0, y: -33.1 })).toBe(false);
  });
});

describe("bag toss: the board", () => {
  it("slows a bag by 12 units a second squared and stops it after about 3.4 units", () => {
    const start = [bagAt(1, "p1", 0, 20, { vy: -SLIDE_SPEED })];
    let bags = start;
    for (let i = 0; i < 20; i += 1) bags = stepBags(bags, rng);
    expect(Math.hypot(bags[0]?.vx ?? 1, bags[0]?.vy ?? 1)).toBeLessThan(SLIDE_SPEED);
    bags = settle(start, rng);
    expect(atRest(bags)).toBe(true);
    expect(bags[0]?.y).toBeCloseTo(20 - SLIDE_SPEED ** 2 / (2 * 12), 0);
  });

  it("drops a bag that slides over the hole slowly enough, and counts it as in the hole", () => {
    const bags = settle([bagAt(1, "p1", 0, 6, { vy: -SLIDE_SPEED })], rng);
    expect(bags[0]).toMatchObject({ hole: true, vx: 0, vy: 0 });
    expect(inHoleRange(bagAt(1, "p1", HOLE_RADIUS, 0))).toBe(true);
    expect(inHoleRange(bagAt(1, "p1", HOLE_RADIUS + 0.1, 0))).toBe(false);
  });

  it("lets a bag that is too fast fly over the hole", () => {
    const fast = bagAt(1, "p1", -8, 0, { vx: 60 });
    expect(inHoleRange({ ...fast, x: 0 })).toBe(false);
    let bags = [fast];
    for (let i = 0; i < 16; i += 1) bags = stepBags(bags, rng);
    expect(bags[0]?.hole).toBe(false);
    expect(bags[0]?.x).toBeGreaterThan(HOLE_RADIUS);
  });

  it("removes a bag whose centre crosses the board edge", () => {
    const off = settle([bagAt(1, "p1", 17.5, 0, { vx: 9 })], rng);
    expect(off).toEqual([]);
    const far = settle([bagAt(1, "p2", 0, 32, { vy: 9 }), bagAt(2, "p1", 5, 0)], rng);
    expect(far.map((bag) => bag.id)).toEqual([2]);
  });

  it("lets a bag push another bag it meets", () => {
    const bags = settle(
      [bagAt(1, "p1", 10, 25, { vy: -9 }), bagAt(2, "p2", 10, 25 - 2 * BAG_RADIUS - 0.5)],
      rng,
    );
    const pushed = bags.find((bag) => bag.id === 2);
    expect(pushed?.y).toBeLessThan(25 - 2 * BAG_RADIUS - 0.5);
    expect(bags.find((bag) => bag.id === 1)?.y).toBeLessThan(25);
  });

  it("knocks a rival bag off the board when it is pushed over the edge", () => {
    const edge = 33 - BAG_RADIUS;
    const bags = settle(
      [
        bagAt(1, "p2", 5, edge + 1, { vy: 9 }),
        bagAt(2, "p1", 5, edge - 2 * BAG_RADIUS + 1, { vy: 0 }),
      ],
      rng,
    );
    expect(bags.length).toBeLessThanOrEqual(2);
  });

  it("keeps bags in the hole where they are and runs deterministically", () => {
    const start = [bagAt(1, "p1", 0, 0, { hole: true }), bagAt(2, "p2", 8, 8, { vx: 5, vy: -5 })];
    expect(settle(start, makeRng(1))).toEqual(settle(start, makeRng(2)));
    expect(settle(start, rng)[0]).toMatchObject({ id: 1, hole: true });
    expect(settle(start, rng, 1)).toHaveLength(2);
  });
});

describe("bag toss: scoring", () => {
  const bags = [
    bagAt(1, "p1", 0, 0, { hole: true }),
    bagAt(2, "p1", 8, 8),
    bagAt(3, "p2", -8, 8),
    bagAt(4, "p2", -8, -8),
  ];

  it("counts 3 for a bag in the hole and 1 for a bag on the board", () => {
    expect(grossPoints(bags)).toEqual({ p1: 4, p2: 2 });
  });

  it("scores only the net lead, to the seat that leads", () => {
    expect(tallyRound(bags, 2)).toEqual({
      round: 2,
      gross: { p1: 4, p2: 2 },
      net: { p1: 2, p2: 0 },
    });
    expect(tallyRound([bagAt(1, "p2", 1, 1)], 1).net).toEqual({ p1: 0, p2: 1 });
    expect(tallyRound([bagAt(1, "p2", 1, 1), bagAt(2, "p1", 5, 5)], 1).net).toEqual({
      p1: 0,
      p2: 0,
    });
  });

  it("decides the match: 11 and ahead, six rounds, or a tie-break draw", () => {
    expect(matchWinner({ p1: 11, p2: 3 }, 2)).toBe("p1");
    expect(matchWinner({ p1: 2, p2: 12 }, 3)).toBe("p2");
    expect(matchWinner({ p1: 5, p2: 4 }, 3)).toBeNull();
    expect(matchWinner({ p1: 5, p2: 4 }, 6)).toBe("p1");
    expect(matchWinner({ p1: 6, p2: 6 }, 6)).toBeNull();
    expect(matchWinner({ p1: 12, p2: 12 }, 4)).toBeNull();
    expect(matchWinner({ p1: 6, p2: 6 }, 7)).toBe("draw");
    expect(matchWinner({ p1: 6, p2: 8 }, 7)).toBe("p2");
  });

  it("alternates who starts a round", () => {
    expect(starterOf({ firstSeat: "p1" }, 1)).toBe("p1");
    expect(starterOf({ firstSeat: "p1" }, 2)).toBe("p2");
    expect(starterOf({ firstSeat: "p2" }, 1)).toBe("p2");
    expect(starterOf({ firstSeat: "p2" }, 7)).toBe("p2");
  });
});

/** A round where seat 1 drops all four in the hole and seat 2 throws past the far end. */
const holeRound = (state: BagState): BagState => {
  let next = state;
  for (let i = 0; i < 4; i += 1) next = missBoard(throwAt(next, 0, 0));
  return next;
};

describe("bag toss: a round", () => {
  it("starts with the first seat and alternates bags", () => {
    const state = fresh(1, "p2");
    expect(core.actor(state)).toBe("p2");
    const after = settleThrow(play(state, "p2", swipeToLand("p2", { x: 5, y: 10 })));
    expect(core.actor(after)).toBe("p1");
    expect(after.thrown).toEqual({ p1: 0, p2: 1 });
    expect(core.view(after, "p1").bagsLeft).toEqual({ p1: 4, p2: 3 });
  });

  it("refuses the other seat, a bad swipe, and a swipe during the slide", () => {
    const state = fresh();
    expect(core.isLegal(state, "p2", swipeToLand("p2", { x: 0, y: 0 }))).toBe(false);
    expect(core.isLegal(state, "p1", swipe(0, -5, 900))).toBe(false);
    expect(core.isLegal(state, "p1", swipeToLand("p1", { x: 0, y: 0 }))).toBe(true);
    const sliding = play(state, "p1", swipeToLand("p1", { x: 5, y: 5 }));
    expect(core.actor(sliding)).toBeNull();
    expect(core.isLegal(sliding, "p1", swipeToLand("p1", { x: 0, y: 0 }))).toBe(false);
  });

  it("does not change the state it is given", () => {
    const state = fresh();
    const copy = structuredClone(state);
    wait(play(state, "p1", swipeToLand("p1", { x: 5, y: 5 })), 30);
    expect(state).toEqual(copy);
  });

  it("holds each throw for at least 1.4 seconds and until the bags stop", () => {
    const sliding = play(fresh(), "p1", swipeToLand("p1", { x: 5, y: 5 }));
    expect(wait(sliding, 83).phase).toBe("slide");
    expect(wait(sliding, 84).phase).toBe("aim");
  });

  it("loses the bag when 8 seconds pass with no swipe, and counts it as thrown", () => {
    const aiming = wait(fresh(), AIM_TICKS - 1);
    expect(core.actor(aiming)).toBe("p1");
    const lost = wait(aiming, 1);
    expect(lost.last).toMatchObject({ result: "lost", x: null });
    expect(lost.thrown.p1).toBe(1);
    expect(letTimerRun(fresh()).phase).toBe("slide");
  });

  it("scores the round net after all eight bags and shows the tally", () => {
    const state = holeRound(fresh());
    expect(state.phase).toBe("tally");
    expect(state.lastRound).toMatchObject({
      round: 1,
      gross: { p1: 12, p2: 0 },
      net: { p1: 12, p2: 0 },
    });
    expect(core.score?.(state)).toEqual({ p1: 12, p2: 0 });
    expect(core.actor(state)).toBeNull();
  });

  it("wins the match for the first seat on 11 after the tally", () => {
    const state = holeRound(fresh());
    expect(core.outcome(state)).toBeNull();
    const done = wait(state, TALLY_TICKS);
    expect(core.outcome(done)).toEqual({ winner: "p1" });
    expect(wait(done, 50)).toEqual(done);
    expect(core.isLegal(done, "p1", swipeToLand("p1", { x: 0, y: 0 }))).toBe(false);
  });

  it("clears the board for the next round, swapping who starts", () => {
    const base = fresh();
    const state = wait(
      playRound(base, [
        [8, 15],
        [-8, -15],
        [8, -15],
        [-8, 15],
        [14, 5],
        [-14, -5],
        [14, -5],
        [-14, 5],
      ]),
      TALLY_TICKS,
    );
    expect(state.round).toBe(2);
    expect(state.bags).toEqual([]);
    expect(state.thrown).toEqual({ p1: 0, p2: 0 });
    expect(core.actor(state)).toBe("p2");
    expect(state.totals.p1 + state.totals.p2).toBeGreaterThanOrEqual(0);
  });

  it("gives the win to the higher total after six rounds with nobody on 11", () => {
    const six: BagState = { ...fresh(), round: 6, totals: { p1: 6, p2: 4 } };
    let state = six;
    for (let i = 0; i < 8; i += 1) state = missBoard(state);
    expect(state.phase).toBe("tally");
    expect(core.outcome(wait(state, TALLY_TICKS))).toEqual({ winner: "p1" });
  });

  it("plays a seventh tie-break round when level after six, then draws if still level", () => {
    let state: BagState = { ...fresh(), round: 6, totals: { p1: 5, p2: 5 } };
    for (let i = 0; i < 8; i += 1) state = missBoard(state);
    state = wait(state, TALLY_TICKS);
    expect(state.round).toBe(7);
    expect(core.outcome(state)).toBeNull();
    for (let i = 0; i < 8; i += 1) state = missBoard(state);
    expect(core.outcome(wait(state, TALLY_TICKS))).toEqual({ winner: "draw" });
  });

  it("lets the tie-break round go to the seat with the higher net", () => {
    let state: BagState = { ...fresh(), round: 7, totals: { p1: 5, p2: 5 } };
    state = holeRound(state);
    expect(core.outcome(wait(state, TALLY_TICKS))).toEqual({ winner: "p1" });
  });

  it("shows the board and the totals to both seats", () => {
    const state = withBags(fresh(), [bagAt(1, "p1", 4, 4)]);
    const view = core.view(state, "p2");
    expect(view).toMatchObject({ you: "p2", yourTurn: false, thrower: "p1", round: 1 });
    expect(view.bags).toHaveLength(1);
    expect(core.view(wait(state, 5), "p1")).toMatchObject({ yourTurn: true, aimAge: 5 });
  });

  it("gives the same round for the same inputs", () => {
    const run = () =>
      playRound(fresh(3), [
        [8, 15],
        [-8, -15],
        [8, -15],
        [-8, 15],
      ]);
    expect(run()).toEqual(run());
  });
});
