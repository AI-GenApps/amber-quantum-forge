import { describe, expect, it } from "vitest";
import { createPuttBot } from "./bot";
import { createPuttCore } from "./core";
import {
  act,
  advance,
  GOLF_TEST_CONFIG as config,
  DUD,
  playMatch,
  settle,
  startState,
} from "./fixtures";
import { gateX, makeTopCourse } from "./top-course";
import type { Shot, TopConfig } from "./types";

const core = createPuttCore(config, createPuttBot(config));
const fresh = (seed = 1, c: TopConfig = config) => startState(c, seed);

/** Straight up the plain hole at 96 units per second: arrives at about 51 and drops in. */
const STRAIGHT: Shot = { angle: Math.PI / 2, power: 0.8 };

/** Seat 1 wins the holes in `p1Wins`, seat 2 the holes in `p2Wins`, the rest are level (both miss). */
const script =
  (p1Wins: number[], p2Wins: number[] = []) =>
  (s: { hole: number; turn: "p1" | "p2" }): Shot => {
    const winner = p1Wins.includes(s.hole) ? "p1" : p2Wins.includes(s.hole) ? "p2" : null;
    return winner === s.turn ? STRAIGHT : DUD;
  };

describe("mini-golf style rules on the top plane", () => {
  it("rolls a straight shot into the hole", () => {
    const s = settle(act(act(fresh(), { type: "aim", dx: 0, dy: 45 }), { type: "release" }));
    expect(s.holed.p1).toBe(true);
    expect(s.lies.p1).toEqual({ x: 50, y: 30 });
  });

  it("ends a match as soon as one seat leads by two holes", () => {
    const end = playMatch(fresh(), script([0, 1]));
    expect(end.history).toHaveLength(2);
    expect(end.hole).toBe(1);
    expect(end.winner).toBe("p1");
    expect(end.history.map((h) => h.points.p1)).toEqual([1, 1]);
  });

  it("gives the match to the leader by one hole after the last match hole", () => {
    const end = playMatch(fresh(), script([0]));
    expect(end.history).toHaveLength(3);
    expect(end.winner).toBe("p1");
    expect(playMatch(fresh(), script([], [2])).winner).toBe("p2");
  });

  it("plays sudden-death holes on equal points and a won hole decides", () => {
    const end = playMatch(fresh(), script([0], [1, 3]));
    expect(end.history).toHaveLength(4);
    expect(end.winner).toBe("p2");
    const second = playMatch(fresh(), script([0, 4], [1]));
    expect(second.history).toHaveLength(5);
    expect(second.winner).toBe("p1");
  });

  it("is a draw when level through every sudden-death hole", () => {
    const end = playMatch(fresh(), script([0], [1]));
    expect(end.history).toHaveLength(5);
    expect(end.winner).toBe("draw");
    expect(core.score?.(end)).toEqual({ p1: 1, p2: 1 });
  });

  it("counts a hole not holed in 3 tries as 4 strokes and scores nothing when level", () => {
    const end = playMatch(fresh(), script([]), 100);
    expect(end.history[0]).toMatchObject({
      strokes: { p1: 4, p2: 4 },
      points: { p1: 0, p2: 0 },
      used: { p1: 3, p2: 3 },
    });
    expect(end.winner).toBe("draw");
  });

  it("loses a try on the clock", () => {
    expect(advance(fresh(), 601).used.p1).toBe(1);
  });
});

describe("the round seed picks the mirror image of each hole", () => {
  const lopsided: TopConfig = {
    ...config,
    courses: config.courses.map((c) =>
      makeTopCourse({ name: c.name, tee: { x: 20, y: 140 }, hole: { x: 30, y: 30 } }),
    ),
  };
  const tees = (seed: number) =>
    fresh(seed, lopsided).courses.map((c) => (c.plane === "top" ? c.tee.x : 0));

  it("mirrors some holes and not others, the same way for the same seed", () => {
    const all = [1, 2, 3, 4].flatMap(tees);
    expect(all).toContain(20);
    expect(all).toContain(80);
    expect(tees(5)).toEqual(tees(5));
  });

  it("starts each ball on its mirrored tee", () => {
    const s = fresh(2, lopsided);
    const course = s.courses[0];
    expect(s.lies.p1).toEqual(course?.plane === "top" ? course.tee : null);
  });
});

describe("the sliding gate in the view", () => {
  const gated: TopConfig = {
    ...config,
    courses: config.courses.map((c) =>
      makeTopCourse({
        name: c.name,
        tee: { x: 50, y: 140 },
        hole: { x: 50, y: 30 },
        gate: { y: 90, halfWidth: 14, thickness: 3, minX: 20, maxX: 80, period: 144 },
      }),
    ),
  };

  it("reports where the gate is at the current step, and none on an open hole", () => {
    const s = advance(fresh(1, gated), 36);
    const view = core.view(s, "p1");
    const course = s.courses[0];
    expect(course?.plane === "top" && course.gate !== null ? view.gateX : null).toBe(
      course?.plane === "top" && course.gate !== null ? gateX(course.gate, 36) : null,
    );
    expect(view.gateX).toBe(50);
    expect(core.view(fresh(), "p1").gateX).toBeNull();
  });

  it("shows a short aim line for a pull", () => {
    const view = core.view(act(fresh(), { type: "aim", dx: 0, dy: 40 }), "p1");
    expect(view.preview.length).toBeGreaterThan(0);
    expect(view.preview.every((p) => p.y < 140)).toBe(true);
  });
});
