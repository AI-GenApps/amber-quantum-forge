import { describe, expect, it } from "vitest";
import { AIM_LIMIT_TICKS } from "../8-putt-shot/constants";
import {
  act,
  advance,
  DUD,
  fire,
  holingShot,
  nextHole,
  playMatch,
  settle,
  shoot,
  startState,
} from "../8-putt-shot/fixtures";
import { isLegal } from "../8-putt-shot/rules";
import { decide, holeResult } from "../8-putt-shot/scoring";
import { mirrorTop } from "../8-putt-shot/top-course";
import type { TopCourse } from "../8-putt-shot/types";
import { core, MINI_GOLF_CONFIG, MINI_GOLF_COURSES } from "./index";

const fresh = (seed = 1) => startState(MINI_GOLF_CONFIG, seed);

describe("mini golf: a stroke", () => {
  it("launches opposite to the pull with a speed of up to 120 units per second", () => {
    const s = act(act(fresh(), { type: "aim", dx: 0, dy: 56 }), { type: "release" });
    expect(s.stage).toBe("flight");
    expect(s.flight?.ball.vx).toBeCloseTo(0, 6);
    expect(s.flight?.ball.vy).toBeCloseTo(-120);
    const half = act(act(fresh(), { type: "aim", dx: 28, dy: 0 }), { type: "release" });
    expect(half.flight?.ball.vx).toBeCloseTo(-60);
  });

  it("accepts a pull in any direction and cancels one under 8 points", () => {
    for (const [dx, dy] of [
      [30, 0],
      [-30, 0],
      [0, -30],
      [0, 30],
      [20, 20],
    ] as const) {
      expect(isLegal(act(fresh(), { type: "aim", dx, dy }), "p1", { type: "release" })).toBe(true);
    }
    const short = act(act(fresh(), { type: "aim", dx: 2, dy: 2 }), { type: "release" });
    expect(short.stage).toBe("aim");
    expect(short.used.p1).toBe(0);
  });

  it("keeps a ball inside the walls however hard it is hit", () => {
    for (const [dx, dy] of [
      [56, 0],
      [-56, 0],
      [0, -56],
      [40, 40],
    ] as const) {
      const done = settle(act(act(fresh(), { type: "aim", dx, dy }), { type: "release" }));
      const ball = done.lies.p1;
      expect(ball.x).toBeGreaterThan(0);
      expect(ball.x).toBeLessThan(100);
      expect(ball.y).toBeGreaterThan(0);
      expect(ball.y).toBeLessThan(160);
    }
  });

  it("adds a penalty stroke and leaves the ball when 10 seconds pass with no pull", () => {
    const lost = advance(fresh(), AIM_LIMIT_TICKS + 1);
    expect(lost.used.p1).toBe(1);
    expect(lost.lies.p1).toEqual(fresh().lies.p1);
    expect(settle(lost).turn).toBe("p2");
  });
});

describe("mini golf: a hole", () => {
  it("lets each seat take up to 6 strokes and counts an unholed hole as 7", () => {
    let s = shoot(fresh(), holingShot(fresh()));
    for (let i = 0; i < 6; i += 1) s = shoot(s, DUD);
    expect(s.stage).toBe("card");
    expect(s.history[0]).toMatchObject({
      used: { p1: 1, p2: 6 },
      strokes: { p1: 1, p2: 7 },
      points: { p1: 1, p2: 0 },
    });
  });

  it("alternates strokes and skips a seat that has holed", () => {
    let s = shoot(fresh(), DUD);
    expect(s.turn).toBe("p2");
    s = shoot(s, holingShot(s));
    expect(s.holed).toEqual({ p1: false, p2: true });
    expect(s.turn).toBe("p1");
  });

  it("alternates which seat strokes first on each hole", () => {
    let s = shoot(fresh(), holingShot(fresh()));
    s = nextHole(shoot(s, holingShot(s)));
    expect(s.hole).toBe(1);
    expect(s.turn).toBe("p2");
  });

  it("gives the point to the seat with fewer strokes and none when they are level", () => {
    const level = holeResult(MINI_GOLF_CONFIG, { p1: 2, p2: 2 }, { p1: true, p2: true });
    expect(level.points).toEqual({ p1: 0, p2: 0 });
    const lead = holeResult(MINI_GOLF_CONFIG, { p1: 3, p2: 2 }, { p1: true, p2: true });
    expect(lead.points).toEqual({ p1: 0, p2: 1 });
  });
});

describe("mini golf: the match", () => {
  const holer = holingShot;

  it("ends as soon as one seat leads by 2 points after a hole", () => {
    const end = playMatch(fresh(), (s) => (s.turn === "p1" ? holer(s) : DUD));
    expect(end.history).toHaveLength(2);
    expect(end.hole).toBe(1);
    expect(end.history.map((h) => h.strokes.p2)).toEqual([7, 7]);
    expect(core.outcome(end)).toEqual({ winner: "p1" });
    expect(core.score?.(end)).toEqual({ p1: 2, p2: 0 });
    const other = playMatch(startState(MINI_GOLF_CONFIG, 4, "p2"), (s) =>
      s.turn === "p2" ? holer(s) : DUD,
    );
    expect(core.outcome(other)).toEqual({ winner: "p2" });
  });

  it("is a draw when every hole is level, through all three sudden-death holes", () => {
    const end = playMatch(fresh(), () => DUD, 1000);
    expect(end.history).toHaveLength(12);
    expect(end.hole).toBe(11);
    expect(core.outcome(end)).toEqual({ winner: "draw" });
    expect(core.actor(end)).toBeNull();
  });

  it("is deterministic", () => {
    const play = () => playMatch(fresh(5), (s) => (s.turn === "p1" ? holer(s) : DUD));
    expect(play()).toEqual(play());
  });
});

describe("mini golf: scoring a long match", () => {
  const cfg = MINI_GOLF_CONFIG;
  const won = (seat: "p1" | "p2") =>
    seat === "p1"
      ? holeResult(cfg, { p1: 1, p2: 2 }, { p1: true, p2: true })
      : holeResult(cfg, { p1: 2, p2: 1 }, { p1: true, p2: true });
  const tie = holeResult(cfg, { p1: 2, p2: 2 }, { p1: true, p2: true });
  const swing = (n: number) => Array.from({ length: n }, (_, i) => won(i % 2 === 0 ? "p1" : "p2"));

  it("keeps playing while the lead is under 2 and gives the leader the match after 9 holes", () => {
    const eight = swing(8);
    expect(decide(cfg, eight)).toBeNull();
    expect(decide(cfg, [...eight, won("p1")])).toBe("p1");
    expect(decide(cfg, [...eight, tie])).toBeNull();
  });

  it("plays sudden death on equal points: a won hole decides, three level holes draw", () => {
    const nine = [...swing(8), tie];
    expect(decide(cfg, nine)).toBeNull();
    expect(decide(cfg, [...nine, won("p2")])).toBe("p2");
    expect(decide(cfg, [...nine, tie, tie])).toBeNull();
    expect(decide(cfg, [...nine, tie, tie, won("p1")])).toBe("p1");
    expect(decide(cfg, [...nine, tie, tie, tie])).toBe("draw");
  });
});

describe("mini golf: mirror images", () => {
  const teeXs = (seed: number) =>
    startState(MINI_GOLF_CONFIG, seed).courses.map((c) => (c.plane === "top" ? c.tee.x : 0));

  it("lets the seed choose the mirror image of each hole, the same way every time", () => {
    expect(teeXs(3)).toEqual(teeXs(3));
    const hole2 = [1, 2, 3, 4, 5, 6].map((seed) => teeXs(seed)[1]);
    expect(new Set(hole2)).toEqual(new Set([24, 76]));
  });

  it("keeps every mirrored hole a mirror of the authored one", () => {
    const s = startState(MINI_GOLF_CONFIG, 2);
    s.courses.forEach((course, i) => {
      const authored = MINI_GOLF_COURSES[i] as TopCourse;
      const same = JSON.stringify(course) === JSON.stringify(authored);
      const mirrored = JSON.stringify(course) === JSON.stringify(mirrorTop(authored));
      expect(same || mirrored).toBe(true);
    });
  });

  it("moves the sliding gate over time in the view", () => {
    const base = { ...fresh(), hole: 6 };
    const at = (tick: number) => core.view({ ...base, tick }, "p1").gateX;
    expect(at(0)).not.toBeNull();
    expect(at(72)).not.toBe(at(0));
    expect(at(144)).toBe(at(0));
  });

  it("starts a mirrored hole with the ball on its mirrored tee", () => {
    const s = startState(MINI_GOLF_CONFIG, 2);
    const course = s.courses[0] as TopCourse;
    expect(s.lies.p1).toEqual(course.tee);
    expect(fire(s, DUD).stage).toBe("flight");
  });
});
