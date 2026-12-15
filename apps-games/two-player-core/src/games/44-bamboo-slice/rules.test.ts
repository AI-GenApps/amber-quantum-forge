import { describe, expect, it } from "vitest";
import {
  AIM_TICKS,
  CANE_COUNT,
  FLIGHT_TICKS,
  RETURN_TICKS,
  STAR_START,
  THROW_CAP,
} from "./constants";
import {
  makeRng,
  rowOf,
  run,
  startState,
  straight,
  swipe,
  throwAndSettle,
  withCanes,
} from "./fixtures";
import {
  caneCentre,
  caneSpan,
  canesCutAt,
  crossingX,
  flightPath,
  headingOf,
  isThrowingSwipe,
  offsetAt,
  starAt,
  swipeFor,
  throwAgainst,
} from "./flight";
import { bambooSliceCore as core, meta } from "./index";
import { fullRow, standing, targetsOf } from "./rules";
import type { BambooAction } from "./types";

const rad = (deg: number) => (deg * Math.PI) / 180;

describe("44 Bamboo Slice metadata and setup", () => {
  it("describes the game", () => {
    expect(meta).toEqual({
      id: 44,
      slug: "bamboo-slice",
      name: "Bamboo Slice",
      arch: "AS",
      minTouchPoints: 1,
      hasBot: true,
    });
    expect(core.id).toBe("44-bamboo-slice");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.bot).toBeDefined();
  });

  it("starts with 7 standing canes each and the first seat to throw", () => {
    const state = startState(3, "p2");
    expect(state.canes.p1).toEqual(fullRow());
    expect(state.canes.p2).toEqual(fullRow());
    expect(fullRow()).toHaveLength(CANE_COUNT);
    expect(core.actor(state)).toBe("p2");
    expect(core.score?.(state)).toEqual({ p1: 7, p2: 7 });
    expect(core.outcome(state)).toBeNull();
  });

  it("lays 7 canes of 10 units with 4 unit gaps across 94 units", () => {
    expect(caneSpan(0)).toEqual({ left: 3, right: 13 });
    expect(caneSpan(6).right).toBe(97);
    expect(caneCentre(3)).toBe(50);
  });
});

describe("44 Bamboo Slice flight", () => {
  it("a straight throw travels straight up the middle", () => {
    expect(crossingX(0, 0)).toBeCloseTo(50);
    expect(starAt(0, 0, 0)).toEqual(STAR_START);
    expect(starAt(0, 0, 1).y).toBe(4);
  });

  it("the offset is tan(heading) * 106 * s plus spin * 22 * s squared", () => {
    expect(offsetAt(rad(10), 0, 0.5)).toBeCloseTo(Math.tan(rad(10)) * 53);
    expect(offsetAt(0, 1, 0.5)).toBeCloseTo(5.5);
    expect(offsetAt(0, -1, 1)).toBeCloseTo(-22);
  });

  it("a bend to the right lands to the right, a bend to the left to the left", () => {
    expect(crossingX(0, 1)).toBeGreaterThan(50);
    expect(crossingX(0, -1)).toBeLessThan(50);
  });

  it("samples a path of evenly spaced points", () => {
    const path = flightPath(rad(5), 0.5, 4);
    expect(path).toHaveLength(5);
    expect(path[0]).toEqual(STAR_START);
    expect(path[4]?.y).toBeCloseTo(4);
  });

  it("clamps the heading to 35 degrees and the spin to 1", () => {
    expect(headingOf(1000, -10)).toBeCloseTo(rad(35));
    expect(headingOf(-1000, -10)).toBeCloseTo(-rad(35));
    expect(headingOf(0, -50)).toBe(0);
    const thrown = throwAgainst(fullRow(), 2, 5);
    expect(thrown.heading).toBeCloseTo(rad(35));
    expect(thrown.spin).toBe(1);
  });

  it("cuts the canes the star overlaps, at most the two nearest", () => {
    expect(canesCutAt(fullRow(), 50)).toEqual([3]);
    expect(canesCutAt(fullRow(), 58)).toEqual([3, 4]);
    // 12 wide star over 10 wide canes 14 apart can touch three; only the two nearest are cut.
    expect(canesCutAt(fullRow(), 57).length).toBeLessThanOrEqual(2);
    expect(canesCutAt(fullRow(), 3)).toEqual([0]);
  });

  it("cuts only standing canes and nothing through a gap", () => {
    const row = rowOf(0, 1, 5, 6);
    expect(canesCutAt(row, 50)).toEqual([]);
    expect(canesCutAt(row, 27)).toEqual([1]);
  });

  it("a star that leaves the field sideways cuts nothing", () => {
    const thrown = throwAgainst(fullRow(), rad(35), 0);
    expect(thrown.out).toBe(true);
    expect(thrown.cut).toEqual([]);
    expect(canesCutAt(fullRow(), -3)).toEqual([]);
    expect(canesCutAt(fullRow(), 104)).toEqual([]);
  });

  it("swipeFor gives a swipe that reads back as the same heading and spin", () => {
    const action = swipeFor(rad(12), -0.4);
    expect(headingOf(action.dx, action.dy)).toBeCloseTo(rad(12));
    expect(action.curve).toBe(-0.4);
    expect(isThrowingSwipe(action)).toBe(true);
  });
});

describe("44 Bamboo Slice throws", () => {
  it("a swipe starts the flight and the cut lands when the star reaches the row", () => {
    let state = swipe(startState(), "p1", straight);
    expect(state.stage).toBe("flight");
    expect(standing(state.canes.p2)).toBe(7);
    state = run(state, FLIGHT_TICKS - 1);
    expect(state.stage).toBe("flight");
    state = run(state, 1);
    expect(state.stage).toBe("return");
    expect(standing(state.canes.p2)).toBe(6);
    expect(state.canes.p2[3]).toBe(false);
    expect(state.throws).toEqual({ p1: 1, p2: 0 });
    expect(state.last?.cut).toEqual([3]);
  });

  it("the rival's row is mirrored: a cut at the thrower's left is the rival's right", () => {
    const state = throwAndSettle(startState(), swipeFor(-rad(20), 0));
    // Window 5.4 to 17.4 overlaps the first two canes at the thrower's left.
    expect(state.last?.cut).toEqual([0, 1]);
    expect(state.canes.p2[6]).toBe(false);
    expect(state.canes.p2[5]).toBe(false);
    expect(standing(state.canes.p2)).toBe(5);
    expect(targetsOf(state, "p1")).toEqual([...state.canes.p2].reverse());
  });

  it("passes the turn after the return beat", () => {
    let state = swipe(startState(), "p1", straight);
    state = run(state, FLIGHT_TICKS + RETURN_TICKS - 1);
    expect(state.turn).toBe("p1");
    state = run(state, 1);
    expect(state.stage).toBe("aim");
    expect(state.turn).toBe("p2");
    expect(core.actor(state)).toBe("p2");
  });

  it("seat 2 can throw first and seat 1 is the one cut", () => {
    const state = throwAndSettle(startState(1, "p2"), straight);
    expect(state.canes.p1[3]).toBe(false);
    expect(state.turn).toBe("p1");
  });

  it("runs out the 8 s: the throw is lost and counts as a throw", () => {
    const state = run(startState(), AIM_TICKS);
    expect(state.stage).toBe("return");
    expect(state.last?.lost).toBe(true);
    expect(state.last?.path).toEqual([]);
    expect(state.throws.p1).toBe(1);
    expect(state.canes.p2).toEqual(fullRow());
  });

  it("does not change the state it is given", () => {
    const state = startState();
    const copy = JSON.parse(JSON.stringify(state));
    swipe(state, "p1", straight);
    run(state, 5);
    expect(state).toEqual(copy);
  });

  it("nothing changes once the round is over", () => {
    const over = { ...startState(), stage: "over" as const, winner: "p1" as const };
    expect(run(over, 10)).toEqual(over);
    expect(core.actor(over)).toBeNull();
  });
});

describe("44 Bamboo Slice illegal input", () => {
  const state = startState();
  const bad: [string, BambooAction][] = [
    ["a swipe that is too short", { type: "swipe", dx: 0, dy: -29, curve: 0 }],
    ["a downward swipe", { type: "swipe", dx: 0, dy: 60, curve: 0 }],
    ["a sideways swipe", { type: "swipe", dx: 60, dy: 0, curve: 0 }],
    ["a slow swipe", { type: "swipe", dx: 0, dy: -60, curve: 0, speed: 299 }],
    ["a swipe with a NaN speed", { type: "swipe", dx: 0, dy: -60, curve: 0, speed: Number.NaN }],
    ["a NaN vector", { type: "swipe", dx: Number.NaN, dy: -60, curve: 0 }],
    ["an infinite curve", { type: "swipe", dx: 0, dy: -60, curve: Number.POSITIVE_INFINITY }],
    ["an unknown action", { type: "tap" } as unknown as BambooAction],
  ];
  it.each(bad)("refuses %s", (_name, action) => {
    expect(core.isLegal(state, "p1", action)).toBe(false);
    expect(() => swipe(state, "p1", action)).toThrow(/not a throw/);
  });

  it("refuses the seat that is not throwing", () => {
    expect(core.isLegal(state, "p2", straight)).toBe(false);
    expect(() => swipe(state, "p2", straight)).toThrow();
  });

  it("refuses a swipe while the star is in the air or returning", () => {
    const flying = swipe(state, "p1", straight);
    expect(core.isLegal(flying, "p1", straight)).toBe(false);
    expect(core.isLegal(run(flying, FLIGHT_TICKS), "p1", straight)).toBe(false);
  });

  it("accepts a swipe of exactly 30 units at exactly 300 per second", () => {
    expect(core.isLegal(state, "p1", { type: "swipe", dx: 0, dy: -30, curve: 0, speed: 300 })).toBe(
      true,
    );
  });

  it("a swipe with no timing is accepted and a curve beyond 1 is clamped", () => {
    const after = swipe(state, "p1", { type: "swipe", dx: 0, dy: -60, curve: 9 });
    expect(after.flight?.spin).toBe(1);
  });

  it("offers legal swipes through legalActions", () => {
    const actions = core.legalActions?.(state, "p1") ?? [];
    expect(actions.length).toBeGreaterThan(10);
    for (const action of actions) expect(core.isLegal(state, "p1", action)).toBe(true);
    expect(core.legalActions?.(state, "p2")).toEqual([]);
  });
});

describe("44 Bamboo Slice winning, drawing and the cap", () => {
  const lastCane = (index: number) => rowOf(index);

  it("wins when the second seat's reply does not clear its own row", () => {
    // Seat 1 has one cane left to cut (index 3 of seat 2's row); seat 2 still has all of its own.
    let state = withCanes(startState(), fullRow(), lastCane(3));
    state = throwAndSettle(state, straight);
    expect(standing(state.canes.p2)).toBe(0);
    // Not over yet: seat 2 has not thrown equally often.
    expect(state.stage).toBe("aim");
    expect(core.outcome(state)).toBeNull();
    state = throwAndSettle(state, { type: "swipe", dx: 0, dy: -60, curve: 0, speed: 600 });
    // seat 2's straight throw cuts seat 1's centre cane only.
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(state.stage).toBe("over");
    expect(core.actor(state)).toBeNull();
  });

  it("seat 2 wins when it clears first and seat 1's reply fails", () => {
    let state = withCanes(startState(), lastCane(3), fullRow());
    state = throwAndSettle(state, swipeFor(rad(35), 0)); // seat 1 throws out of the field
    expect(state.turn).toBe("p2");
    state = throwAndSettle(state, straight);
    expect(core.outcome(state)).toEqual({ winner: "p2" });
  });

  it("a clear by the first seat waits for the reply, and a reply that clears too replays", () => {
    let state = withCanes(startState(), lastCane(3), lastCane(3));
    state = throwAndSettle(state, straight);
    state = throwAndSettle(state, straight);
    expect(core.outcome(state)).toBeNull();
    expect(state.replays).toBe(1);
    // Each seat has its last lost cane back, alone.
    expect(state.canes.p1).toEqual(lastCane(3));
    expect(state.canes.p2).toEqual(lastCane(3));
    expect(state.stage).toBe("aim");
  });

  it("a replay that only one seat clears is won by that seat", () => {
    let state = withCanes(startState(), lastCane(3), lastCane(3));
    state = throwAndSettle(state, straight);
    state = throwAndSettle(state, straight);
    state = throwAndSettle(state, straight);
    state = throwAndSettle(state, swipeFor(rad(35), 0));
    expect(core.outcome(state)).toEqual({ winner: "p1" });
  });

  it("a replay where nobody cuts goes on and is drawn after 3 replays", () => {
    let state = withCanes(startState(), lastCane(3), lastCane(3));
    state = throwAndSettle(state, straight);
    state = throwAndSettle(state, straight);
    expect(state.replays).toBe(1);
    const miss = swipeFor(rad(35), 0);
    state = throwAndSettle(throwAndSettle(state, miss), miss);
    expect(state.replays).toBe(2);
    state = throwAndSettle(throwAndSettle(state, miss), miss);
    expect(state.replays).toBe(3);
    state = throwAndSettle(throwAndSettle(state, miss), miss);
    expect(core.outcome(state)).toEqual({ winner: "draw" });
  });

  it("three replays that clear both rows every time are a draw", () => {
    let state = withCanes(startState(), lastCane(3), lastCane(3));
    for (let pair = 0; pair < 4; pair += 1) {
      state = throwAndSettle(throwAndSettle(state, straight), straight);
    }
    expect(state.replays).toBe(3);
    expect(core.outcome(state)).toEqual({ winner: "draw" });
  });

  const capped = (p1: number, p2: number) => {
    let state = startState();
    state = withCanes(
      state,
      rowOf(...Array.from({ length: p1 }, (_, i) => i)),
      rowOf(...Array.from({ length: p2 }, (_, i) => i)),
    );
    state = { ...state, throws: { p1: THROW_CAP - 1, p2: THROW_CAP - 1 } };
    const miss = swipeFor(rad(35), 0);
    return throwAndSettle(throwAndSettle(state, miss), miss);
  };

  it("after 14 throws each the seat with more canes left wins", () => {
    expect(core.outcome(capped(5, 3))).toEqual({ winner: "p1" });
    expect(core.outcome(capped(2, 6))).toEqual({ winner: "p2" });
  });

  it("after 14 throws each with equal canes left the match is drawn", () => {
    expect(core.outcome(capped(4, 4))).toEqual({ winner: "draw" });
  });

  it("before the cap the round goes on", () => {
    const state = startState();
    const miss = swipeFor(rad(35), 0);
    const after = throwAndSettle(throwAndSettle(state, miss), miss);
    expect(core.outcome(after)).toBeNull();
    expect(after.stage).toBe("aim");
  });

  it("is deterministic: the same inputs give the same states", () => {
    const play = () => {
      let state = startState(9);
      for (const h of [-20, 5, 12, -3, 30]) state = throwAndSettle(state, swipeFor(rad(h), h / 40));
      return state;
    };
    expect(play()).toEqual(play());
    expect(makeRng(1).next()).toBe(makeRng(1).next());
  });
});
