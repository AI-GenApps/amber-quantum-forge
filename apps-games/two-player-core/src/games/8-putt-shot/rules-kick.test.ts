import { describe, expect, it } from "vitest";
import { createPuttBot } from "./bot";
import { AIM_LIMIT_TICKS, CHARGE_TICKS, MIN_HOLD_TICKS } from "./constants";
import { createPuttCore } from "./core";
import {
  act,
  advance,
  KICK_TEST_CONFIG as config,
  DUD,
  fire,
  holingShot,
  playMatch,
  settle,
  startState,
} from "./fixtures";
import { isLegal, releasedShot } from "./rules";
import { chargeAt } from "./shot";

const fresh = (seed = 1) => startState(config, seed);
const core = createPuttCore(config, createPuttBot(config));

describe("angle-power input", () => {
  it("lets the finger move the angle before and after the press", () => {
    const aimed = act(fresh(), { type: "aim", dx: 20, dy: -20 });
    expect(aimed.aim).toEqual({ dx: 20, dy: -20 });
    const held = act(aimed, { type: "hold" });
    expect(held.holdTick).toBe(0);
    expect(act(held, { type: "aim", dx: 10, dy: -30 }).aim).toEqual({ dx: 10, dy: -30 });
  });

  it("refuses to release before a press, to press twice and to cancel with nothing in place", () => {
    const s = fresh();
    expect(isLegal(s, "p1", { type: "release" })).toBe(false);
    expect(isLegal(s, "p1", { type: "cancel" })).toBe(false);
    const held = act(s, { type: "hold" });
    expect(isLegal(held, "p1", { type: "hold" })).toBe(false);
    expect(isLegal(held, "p1", { type: "release" })).toBe(true);
    expect(isLegal(held, "p1", { type: "cancel" })).toBe(true);
    expect(isLegal(held, "p2", { type: "release" })).toBe(false);
  });

  it("kicks with the power the charge meter shows at the moment of release", () => {
    for (const held of [20, 33, 66, 90]) {
      const pressed = advance(
        act(act(fresh(), { type: "aim", dx: 20, dy: -20 }), { type: "hold" }),
        held,
      );
      expect(releasedShot(pressed)?.power).toBeCloseTo(chargeAt(held));
    }
    const kicked = act(
      advance(act(act(fresh(), { type: "aim", dx: 20, dy: -20 }), { type: "hold" }), 33),
      {
        type: "release",
      },
    );
    expect(kicked.stage).toBe("flight");
    expect(kicked.shot?.power).toBeCloseTo(0.5);
    expect(kicked.shot?.angle).toBeCloseTo(Math.PI / 4);
    expect(kicked.used.p1).toBe(1);
    expect(kicked.holdTick).toBeNull();
  });

  it("uses 45 degrees when the press came without a finger position", () => {
    const pressed = advance(act(fresh(), { type: "hold" }), 30);
    expect(releasedShot(pressed)?.angle).toBeCloseTo(Math.PI / 4);
  });

  it("cancels a press shorter than 0.15 s and a press released on an empty meter", () => {
    const quick = act(advance(act(fresh(), { type: "hold" }), MIN_HOLD_TICKS - 1), {
      type: "release",
    });
    expect(quick.stage).toBe("aim");
    expect(quick.holdTick).toBeNull();
    expect(quick.used.p1).toBe(0);
    const empty = act(advance(act(fresh(), { type: "hold" }), 2 * CHARGE_TICKS), {
      type: "release",
    });
    expect(empty.stage).toBe("aim");
    expect(empty.used.p1).toBe(0);
  });

  it("keeps the turn timer running through a cancelled press", () => {
    const cancelled = act(advance(act(fresh(), { type: "hold" }), 3), { type: "release" });
    expect(advance(cancelled, AIM_LIMIT_TICKS - 3).stage).toBe("aim");
    expect(advance(cancelled, AIM_LIMIT_TICKS).stage).toBe("beat");
  });

  it("kicks a press that is held when the time runs out, else loses the kick", () => {
    const held = advance(act(fresh(), { type: "hold" }), 30);
    expect(advance(held, AIM_LIMIT_TICKS).stage).toBe("flight");
    expect(advance(fresh(), AIM_LIMIT_TICKS + 1).used.p1).toBe(1);
  });

  it("shows the finger angle, the charge and the preview to the kicker only", () => {
    const pressed = advance(
      act(act(fresh(), { type: "aim", dx: 20, dy: -20 }), { type: "hold" }),
      33,
    );
    const mine = core.view(pressed, "p1");
    expect(mine.holding).toBe(true);
    expect(mine.charge).toBeCloseTo(0.5);
    expect(mine.shot?.angle).toBeCloseTo(Math.PI / 4);
    expect(mine.preview.length).toBeGreaterThan(1);
    const theirs = core.view(pressed, "p2");
    expect(theirs).toMatchObject({ holding: false, charge: null, shot: null, preview: [] });
    const idle = core.view(act(fresh(), { type: "aim", dx: 20, dy: -20 }), "p1");
    expect(idle.shot?.power).toBe(0);
    expect(idle.preview).toEqual([]);
  });

  it("offers hold and release as legal actions in turn", () => {
    const s = fresh();
    expect(core.legalActions?.(s, "p1")?.map((a) => a.type)).toContain("hold");
    const held = act(s, { type: "hold" });
    expect(core.legalActions?.(held, "p1")?.map((a) => a.type)).not.toContain("hold");
  });
});

describe("kick points", () => {
  it("scores 3 points for a kick holed in one and wins the match after two holes", () => {
    const end = playMatch(fresh(), (s) => (s.turn === "p1" ? holingShot(s) : DUD));
    expect(end.history.map((h) => h.points.p1)).toEqual([3, 3]);
    expect(end.history.map((h) => h.points.p2)).toEqual([0, 0]);
    expect(end.winner).toBe("p1");
    expect(core.score?.(end)).toEqual({ p1: 6, p2: 0 });
  });

  it("draws when both seats score level through the sudden-death hole", () => {
    const end = playMatch(fresh(), holingShot);
    expect(end.history).toHaveLength(3);
    expect(end.winner).toBe("draw");
  });

  it("decides the sudden-death hole by points", () => {
    const end = playMatch(fresh(), (s) => (s.hole === 2 && s.turn === "p2" ? DUD : holingShot(s)));
    expect(end.history).toHaveLength(3);
    expect(end.winner).toBe("p1");
  });

  it("lets a seat use three kicks and scores 1 point for a hole holed on the third", () => {
    let s = fresh();
    s = settle(fire(s, DUD));
    s = settle(fire(s, DUD));
    s = settle(fire(s, DUD));
    s = settle(fire(s, DUD));
    expect(s.used).toEqual({ p1: 2, p2: 2 });
    s = settle(fire(s, DUD));
    expect(s.used).toEqual({ p1: 3, p2: 2 });
    expect(s.turn).toBe("p2");
    s = settle(fire(s, holingShot(s)));
    expect(s.stage).toBe("card");
    expect(s.history[0]?.points).toEqual({ p1: 0, p2: 1 });
  });
});
