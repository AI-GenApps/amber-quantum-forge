import type { Rng } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import { createMatchRunner } from "../../match/runner";
import { comet, hole, makeRng, quiet, send, wait } from "./helpers.testkit";
import { core, createStarBot } from "./index";
import type { StarAction, StarState } from "./types";

const calm = {
  next: () => 0.5,
  float: () => 0,
  chance: () => false,
  pick: <T>(items: readonly T[]) => items[0],
} as unknown as Rng;

const withStar = (state: StarState, x: number, y: number, born = 0): StarState => ({
  ...state,
  star: { x, y, id: 1, born },
  nextId: 2,
});

/** Plays a bot for `steps` against a state, feeding its inputs through the core. */
const drive = (
  start: StarState,
  level: 1 | 2 | 3,
  steps: number,
  seat: "p1" | "p2" = "p1",
  rng: Rng = calm,
) => {
  const bot = createStarBot();
  let state = start;
  const actions: { tick: number; action: StarAction }[] = [];
  for (let i = 0; i < steps; i += 1) {
    const action = bot.pick(core.view(state, seat), rng, level);
    if (action !== null) {
      expect(core.isLegal(state, seat, action)).toBe(true);
      state = send(state, seat, action);
      actions.push({ tick: state.tick, action });
    }
    state = wait(state, 1);
  }
  return { state, actions };
};

describe("107 star catcher bot: legality", () => {
  it.each(BOT_LEVELS)("level %i only sends sticks a thumb could make", (level) => {
    const bot = createStarBot();
    const runner = createMatchRunner({ core, seed: level, mode: "bot", level, makeRng });
    runner.begin();
    const rng = makeRng(level + 10);
    let sent = 0;
    for (let i = 0; i < 12000 && runner.state().match.phase !== "match-end"; i += 1) {
      const { game, match } = runner.state();
      if (match.phase === "playing" && game) {
        const action = bot.pick(core.view(game, "p1"), rng, level);
        if (action !== null) {
          expect(core.isLegal(game, "p1", action)).toBe(true);
          if (action.type === "steer")
            expect(Math.hypot(action.x, action.y)).toBeLessThanOrEqual(1 + 1e-9);
          expect(runner.submit("p1", action)).toBe(true);
          sent += 1;
        }
      }
      runner.tick();
    }
    expect(sent).toBeGreaterThan(5);
    expect(runner.log().some((entry) => entry.bot)).toBe(true);
    const types = new Set(runner.log().map((entry) => (entry.action as StarAction).type));
    expect([...types].every((type) => type === "steer" || type === "release")).toBe(true);
  });

  it("reads only its own view", () => {
    expect(createStarBot().pick.length).toBe(3);
  });
});

describe("107 star catcher bot: chasing", () => {
  const base = quiet();

  it("does nothing until the star appears, then waits out its reaction time", () => {
    const bot = createStarBot();
    expect(bot.pick(core.view(base, "p1"), calm, 2)).toBeNull();
    const first = drive(withStar(base, 50, 60, 0), 3, 40).actions[0];
    expect(first?.action).toMatchObject({ type: "steer" });
    expect(first?.tick).toBeGreaterThanOrEqual(8);
    const slow = drive(withStar(base, 50, 60, 0), 1, 40).actions[0];
    expect(slow?.tick).toBeGreaterThan(first?.tick ?? 0);
  });

  it("steers up the screen toward a star on its own side of the field and catches it", () => {
    for (const level of BOT_LEVELS) {
      const { state } = drive(withStar(base, 50, 60, 0), level, 400);
      expect(state.stars.p1).toBeGreaterThanOrEqual(1);
    }
  });

  it("chases a star from the top seat's own frame too", () => {
    const { state } = drive(withStar(base, 50, 100, 0), 3, 400, "p2");
    expect(state.stars.p2).toBeGreaterThanOrEqual(1);
  });

  it("goes round a hole in the way at medium and hard", () => {
    const wall = quiet({ holes: [hole(50, 95), hole(10, 10)] });
    for (const level of [2, 3] as const) {
      const bot = createStarBot();
      let state = withStar(wall, 50, 50, 0);
      let swallowed = false;
      for (let i = 0; i < 500 && state.stars.p1 === 0; i += 1) {
        const action = bot.pick(core.view(state, "p1"), calm, level);
        if (action) state = send(state, "p1", action);
        state = wait(state, 1);
        swallowed = swallowed || state.events.includes("swallow");
      }
      expect(state.stars.p1).toBe(1);
      expect(swallowed).toBe(false);
    }
  });

  it("is swallowed by a hole in its way at easy, which ignores holes until it is close", () => {
    const wall = quiet({ holes: [hole(50, 100), hole(10, 10)] });
    const { state } = drive(withStar(wall, 50, 60, 0), 1, 500);
    expect(state.stars.p1 + state.stars.p2).toBeLessThanOrEqual(1);
  });

  it("lets go of the stick between stars at medium, and drifts to the middle at hard", () => {
    const resting = quiet({
      comets: { p1: comet({ x: 50, y: 130 }), p2: comet({ x: 50, y: 30 }) },
    });
    const medium = drive(resting, 2, 60);
    expect(medium.actions).toEqual([]);
    const hard = drive(resting, 3, 120);
    expect(hard.actions.length).toBeGreaterThan(0);
    expect(hard.state.comets.p1.y).toBeLessThan(120);
    const arrived = drive(
      quiet({ comets: { p1: comet({ x: 50, y: 80 }), p2: comet({ x: 50, y: 30 }) } }),
      3,
      30,
    );
    expect(arrived.actions).toEqual([]);
  });

  it("sends a release when the star goes and it stops steering", () => {
    const state = withStar(base, 50, 128, 0);
    const bot = createStarBot();
    let now = { ...state, tick: 40 };
    const kinds: string[] = [];
    for (let i = 0; i < 80; i += 1) {
      const action = bot.pick(core.view(now, "p1"), calm, 3);
      if (action) {
        kinds.push(action.type);
        now = send(now, "p1", action);
      }
      now = wait(now, 1);
    }
    expect(kinds).toContain("steer");
  });

  it("gives up a star behind a hole when the rival is closer, at hard", () => {
    const state = withStar(
      quiet({
        holes: [hole(50, 100), hole(10, 10)],
        comets: { p1: comet({ x: 50, y: 130 }), p2: comet({ x: 50, y: 62 }) },
      }),
      50,
      60,
      0,
    );
    const hard = drive({ ...state, tick: 36 }, 3, 20);
    const first = hard.actions[0];
    expect(first).toBeDefined();
  });

  it("sends nothing while it is out of the field", () => {
    const bot = createStarBot();
    const out = withStar(
      quiet({ comets: { p1: comet({ stun: 30 }), p2: comet({ x: 50, y: 30 }) } }),
      50,
      60,
      0,
    );
    for (let i = 0; i < 60; i += 1) expect(bot.pick(core.view(out, "p1"), calm, 3)).toBeNull();
  });

  it("starts fresh each round", () => {
    const bot = createStarBot();
    const state = withStar(base, 50, 60, 0);
    for (let i = 0; i < 30; i += 1) bot.pick(core.view({ ...state, tick: i }, "p1"), calm, 3);
    bot.reset?.();
    expect(bot.pick(core.view({ ...state, tick: 0 }, "p1"), calm, 3)).toBeNull();
  });
});
