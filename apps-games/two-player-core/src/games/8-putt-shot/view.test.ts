import { describe, expect, it } from "vitest";
import {
  act,
  advance,
  DUD,
  fire,
  holingShot,
  playMatch,
  runUntil,
  settle,
  shoot,
  startState,
} from "./fixtures";
import { PUTT_SHOT_CONFIG as config, core, simulateShot } from "./index";
import { armedShot, view } from "./view";

const fresh = () => startState(config, 1);

describe("putt shot view", () => {
  it("describes the hole for both seats, the same way up", () => {
    const s = fresh();
    const a = view(s, "p1");
    const b = view(s, "p2");
    expect(a.course).toBe(b.course);
    expect(a.course.name).toBe("Meadow Opener");
    expect(a).toMatchObject({ you: "p1", turn: "p1", yourTurn: true, holeNo: 1, holeCount: 5 });
    expect(b).toMatchObject({ you: "p2", turn: "p1", yourTurn: false, suddenDeath: false });
    expect(a.triesLeft).toEqual({ p1: 3, p2: 3 });
    expect(a.balls.p1).toMatchObject({ x: 12, holed: false });
    expect(a.gateX).toBeNull();
  });

  it("arms a pull as a shot and previews the first quarter of the flight as dots", () => {
    const aimed = act(fresh(), { type: "aim", dx: -28, dy: 28 });
    const shot = armedShot(aimed);
    expect(shot?.angle).toBeCloseTo(Math.PI / 4);
    const v = view(aimed, "p1");
    expect(v.shot).toEqual(shot);
    const full = simulateShot(config, aimed.courses[0] as never, aimed.lies.p1, shot as never, 0);
    expect(v.preview.length).toBeGreaterThan(2);
    expect(v.preview.length).toBeLessThanOrEqual(Math.ceil((full.ticks * 0.25) / 3));
    expect(v.preview[0]?.x).toBeGreaterThan(12);
    expect(armedShot(fresh())).toBeNull();
    expect(view(fresh(), "p1").preview).toEqual([]);
  });

  it("follows the ball in flight and shows its trail and the result", () => {
    const flying = advance(fire(fresh(), { angle: 0.9, power: 0.4 }), 20);
    const v = view(flying, "p2");
    expect(v.stage).toBe("flight");
    expect(v.balls.p1.x).toBe(flying.flight?.ball.x);
    expect(v.balls.p2.x).toBe(12);
    expect(v.trail.length).toBeGreaterThan(1);
    const done = runUntil(flying, (s) => s.stage === "beat");
    expect(view(done, "p1").last).toMatchObject({ end: "rest", seat: "p1" });
    expect(view(done, "p1").lastOwn).toBe(view(done, "p1").last);
    expect(view(done, "p2").lastOwn).toBeNull();
  });

  it("counts running strokes in the score during a hole and keeps totals on the card", () => {
    let s = shoot(fresh(), DUD);
    expect(view(s, "p1").score).toEqual({ p1: 1, p2: 0 });
    s = shoot(s, holingShot(s));
    s = settle(fire(s, holingShot(s)));
    expect(s.stage).toBe("card");
    expect(core.score?.(s)).toEqual({ p1: 2, p2: 1 });
    expect(view(s, "p1").history).toHaveLength(1);
  });

  it("marks the sudden-death holes and the winner", () => {
    const end = playMatch(fresh(), (s) => (s.hole === 5 && s.turn === "p2" ? DUD : holingShot(s)));
    const v = view(end, "p2");
    expect(v.suddenDeath).toBe(true);
    expect(v.winner).toBe("p1");
    expect(v.holeNo).toBe(6);
    expect(v.timeLeft).toBe(0);
  });
});
