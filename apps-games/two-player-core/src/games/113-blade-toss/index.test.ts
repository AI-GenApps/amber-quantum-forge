import { describe, expect, it } from "vitest";
import { createMatchRunner } from "../../match/runner";
import { createBladeBot } from "./bot";
import { fresh, makeRng, SWIPE_UP } from "./fixtures";
import { core, metadata } from "./index";
import { view } from "./view";

describe("113 Blade Toss core object", () => {
  it("has the catalog metadata", () => {
    expect(metadata).toEqual({
      id: 113,
      slug: "blade-toss",
      name: "Blade Toss",
      arch: "RP",
      minTouchPoints: 2,
      hasBot: true,
    });
    expect(core.id).toBe(`${metadata.id}-${metadata.slug}`);
    expect(core.bot).toBeDefined();
  });

  it("makes the same round whatever the seed, since nothing is random", () => {
    expect(fresh(1)).toEqual(fresh(9));
    expect(fresh(1, "p2")).toEqual(fresh(1, "p1"));
  });
});

describe("113 Blade Toss view", () => {
  it("shows both hands, blades and targets in the seat's own frame, rival at the top", () => {
    const state = fresh();
    const one = view(state, "p1");
    const two = view(state, "p2");
    expect(one.me.hand).toEqual({ x: 50, y: 176 });
    expect(one.rival.hand).toEqual({ x: 50, y: 14 });
    expect(two.me.hand).toEqual({ x: 50, y: 176 });
    expect(one.me.targets).toEqual([
      { x: 16, y: 174 },
      { x: 84, y: 174 },
    ]);
    expect(one.rival.targets).toEqual([
      { x: 16, y: 16 },
      { x: 84, y: 16 },
    ]);
    expect(two.rival.targets[0]).toEqual({ x: 84, y: 174 - 158 });
  });

  it("gives each guard, a hand-line fraction for the wanted place, and the clock", () => {
    const one = view(fresh(), "p1");
    expect(one.me.guard).toEqual({ x1: 38, x2: 62, y: 162 });
    expect(one.rival.guard).toEqual({ x1: 38, x2: 62, y: 28 });
    expect(one.me.want).toBeCloseTo(0.5, 6);
    expect(one.left).toBe(7200);
    expect(one.ready).toBe(true);
  });

  it("shows a blade in flight with its tip, tail and velocity, turned for seat 2", () => {
    const state = core.apply(fresh(), "p1", SWIPE_UP, { rng: makeRng(1) });
    const one = view(state, "p1");
    expect(one.me.blade).toMatchObject({ mode: "flight", vy: -150 });
    expect(one.me.blade.tail.y - one.me.blade.tip.y).toBeCloseTo(12, 6);
    expect(one.me.guard).toBeNull();
    expect(one.ready).toBe(false);
    const two = view(state, "p2");
    expect(two.rival.blade.vy).toBe(150);
    expect(two.rival.blade.tail.y).toBeLessThan(two.rival.blade.tip.y);
    expect(two.rival.blade.tip).toEqual({ x: 50, y: 190 - 162 });
  });

  it("is not ready once the round is over", () => {
    expect(view({ ...fresh(), winner: "p1" }, "p1").ready).toBe(false);
    expect(view({ ...fresh(), draw: true }, "p2").ready).toBe(false);
    expect(view({ ...fresh(), tick: 99999 }, "p1").left).toBe(0);
  });
});

describe("113 Blade Toss in a match", () => {
  const play = (seed: number) => {
    const runner = createMatchRunner({ core, seed, mode: "bot", level: 2, makeRng });
    runner.begin();
    const player = createBladeBot();
    const rng = makeRng(seed);
    for (let i = 0; i < 30000 && runner.state().match.phase !== "match-end"; i += 1) {
      const { match, game } = runner.state();
      if (match.phase === "playing" && game !== null) {
        const action = player.pick(core.view(game, "p1"), rng, 2);
        if (action) runner.submit("p1", action);
      }
      runner.tick();
    }
    return { state: runner.state(), log: runner.log() };
  };

  it("replays: the same seed and inputs give the same result and log", () => {
    const a = play(3);
    const b = play(3);
    expect(b.state.game).toEqual(a.state.game);
    expect(b.log).toEqual(a.log);
    expect(a.state.match.phase).toBe("match-end");
  });

  it("takes input from both seats at once", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    for (let i = 0; i < 200; i += 1) runner.tick();
    expect(runner.submit("p1", { type: "move", x: 0.2 })).toBe(true);
    expect(runner.submit("p2", { type: "move", x: 0.2 })).toBe(true);
    expect(runner.submit("p1", SWIPE_UP)).toBe(true);
    expect(runner.submit("p2", SWIPE_UP)).toBe(true);
    expect(runner.submit("p1", SWIPE_UP)).toBe(false);
  });
});
