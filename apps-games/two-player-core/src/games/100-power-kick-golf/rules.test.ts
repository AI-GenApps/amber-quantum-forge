import { describe, expect, it } from "vitest";
import { AIM_LIMIT_TICKS, CHARGE_TICKS } from "../8-putt-shot/constants";
import {
  act,
  advance,
  DUD,
  fire,
  holingShot,
  nextHole,
  playMatch,
  runUntil,
  settle,
  startState,
} from "../8-putt-shot/fixtures";
import { isLegal } from "../8-putt-shot/rules";
import { core, POWER_KICK_CONFIG } from "./index";

const fresh = (seed = 1) => startState(POWER_KICK_CONFIG, seed);
const press = (angleDeg: number, held: number) => {
  const a = (angleDeg * Math.PI) / 180;
  const aimed = act(fresh(), { type: "aim", dx: Math.cos(a) * 40, dy: -Math.sin(a) * 40 });
  return advance(act(aimed, { type: "hold" }), held);
};

describe("power kick golf: a kick", () => {
  it("kicks along the finger angle with a power from the charge meter", () => {
    const kicked = act(press(60, 33), { type: "release" });
    expect(kicked.stage).toBe("flight");
    expect(kicked.shot?.angle).toBeCloseTo((60 * Math.PI) / 180);
    expect(kicked.shot?.power).toBeCloseTo(0.5);
    expect(kicked.flight?.ball.vx).toBeCloseTo(Math.cos((60 * Math.PI) / 180) * 85 * 0.5);
    expect(kicked.flight?.ball.vy).toBeCloseTo(-Math.sin((60 * Math.PI) / 180) * 85 * 0.5);
  });

  it("clamps the angle to 15 to 75 degrees", () => {
    expect(act(press(5, 30), { type: "release" }).shot?.angle).toBeCloseTo((15 * Math.PI) / 180);
    expect(act(press(89, 30), { type: "release" }).shot?.angle).toBeCloseTo((75 * Math.PI) / 180);
  });

  it("charges up in 1.1 s, down in 1.1 s and kicks with the power at the moment of release", () => {
    expect(act(press(45, CHARGE_TICKS), { type: "release" }).shot?.power).toBe(1);
    expect(act(press(45, CHARGE_TICKS + 33), { type: "release" }).shot?.power).toBeCloseTo(0.5);
    expect(core.view(press(45, 33), "p1").charge).toBeCloseTo(0.5);
    expect(core.view(press(45, CHARGE_TICKS), "p1").charge).toBe(1);
    expect(core.view(press(45, CHARGE_TICKS + 66), "p1").charge).toBe(0);
  });

  it("cancels a press shorter than 0.15 s and keeps the clock running", () => {
    const quick = act(press(45, 8), { type: "release" });
    expect(quick.stage).toBe("aim");
    expect(quick.used.p1).toBe(0);
    expect(quick.holdTick).toBeNull();
    expect(advance(quick, AIM_LIMIT_TICKS - 8).stage).toBe("aim");
  });

  it("only lets the seat to move aim, press and release", () => {
    const pressed = press(45, 10);
    for (const type of ["hold", "release", "cancel"] as const) {
      expect(isLegal(pressed, "p2", { type })).toBe(false);
    }
    expect(isLegal(pressed, "p1", { type: "hold" })).toBe(false);
    expect(isLegal(fresh(), "p1", { type: "release" })).toBe(false);
    expect(isLegal(fresh(), "p1", { type: "aim", dx: Number.NaN, dy: 0 })).toBe(false);
    expect(isLegal(fire(fresh(), DUD), "p1", { type: "hold" })).toBe(false);
  });

  it("puts a kicked ball that leaves the course back at its last lie and spends the kick", () => {
    const out = runUntil(
      fire(fresh(), { angle: Math.PI / 4, power: 1 }),
      (s) => s.stage === "beat",
    );
    expect(out.last?.end).toBe("out");
    expect(out.lies.p1.x).toBe(12);
    expect(out.used.p1).toBe(1);
  });

  it("loses the kick when 10 seconds pass with no press", () => {
    const lost = advance(fresh(), AIM_LIMIT_TICKS + 1);
    expect(lost.stage).toBe("beat");
    expect(lost.used.p1).toBe(1);
    expect(settle(lost).turn).toBe("p2");
  });

  it("drops a kick found by the shared simulation into the cup", () => {
    const start = fresh();
    const shot = holingShot(start);
    const end = settle(fire(start, shot));
    expect(end.holed.p1).toBe(true);
    expect(end.history).toHaveLength(0);
    expect(end.turn).toBe("p2");
  });
});

describe("power kick golf: points and the match", () => {
  const holer = holingShot;

  it("scores 3 points for a hole in one kick, and the first kicker alternates each hole", () => {
    let s = settle(fire(fresh(), holer(fresh())));
    s = settle(fire(s, holer(s)));
    expect(s.history[0]?.points).toEqual({ p1: 3, p2: 3 });
    s = nextHole(s);
    expect(s.hole).toBe(1);
    expect(s.turn).toBe("p2");
  });

  it("scores 2 and 1 points for holes in two and three kicks and none for a miss", () => {
    const end = playMatch(fresh(), (s) => {
      if (s.turn === "p1") return s.used.p1 === 0 && s.hole === 0 ? DUD : holer(s);
      return s.hole === 1 ? DUD : holer(s);
    });
    expect(end.history[0]?.points.p1).toBe(2);
    expect(end.history[1]?.points).toEqual({ p1: 3, p2: 0 });
    expect(end.history[1]?.strokes.p2).toBe(4);
  });

  it("wins the match on the higher total after five holes", () => {
    const end = playMatch(fresh(), (s) => (s.turn === "p1" ? holer(s) : DUD));
    expect(end.history).toHaveLength(5);
    expect(core.score?.(end)?.p1).toBe(15);
    expect(core.score?.(end)?.p2).toBeLessThan(5);
    expect(core.outcome(end)).toEqual({ winner: "p1" });
    const other = playMatch(startState(POWER_KICK_CONFIG, 3, "p2"), (s) =>
      s.turn === "p2" ? holer(s) : DUD,
    );
    expect(core.outcome(other)).toEqual({ winner: "p2" });
  });

  it("plays one sudden-death hole on equal totals and the higher points win", () => {
    const end = playMatch(fresh(), (s) => (s.hole === 5 && s.turn === "p2" ? DUD : holer(s)));
    expect(end.history).toHaveLength(6);
    expect(end.hole).toBe(5);
    expect(core.outcome(end)).toEqual({ winner: "p1" });
  });

  it("is a drawn match when the sudden-death hole is level too", () => {
    const end = playMatch(fresh(), holer);
    expect(end.history).toHaveLength(6);
    expect(core.outcome(end)).toEqual({ winner: "draw" });
    expect(core.actor(end)).toBeNull();
  });

  it("is a drawn match when nobody scores at all", () => {
    const end = playMatch(fresh(), () => null, 100);
    expect(core.outcome(end)).toEqual({ winner: "draw" });
    expect(end.history.every((h) => h.points.p1 === 0 && h.points.p2 === 0)).toBe(true);
  });

  it("is deterministic", () => {
    const play = () => playMatch(fresh(9), (s) => (s.turn === "p1" ? holer(s) : DUD));
    expect(play()).toEqual(play());
  });
});
