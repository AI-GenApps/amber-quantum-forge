import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import { createMatchRunner } from "../../match/runner";
import {
  allCandidates,
  blurPull,
  createSlingBot,
  puckModel,
  scoreAfter,
  slingBot,
  tryFlick,
} from "./bot";
import { PULL_MAX, PULL_MIN, SLING_THINK_TICKS } from "./constants";
import { flick, makeRng, place, pullBack, run, send, startState } from "./fixtures";
import { slingPuckCore as core } from "./index";
import type { SlingView } from "./types";

const readyView = (seed = 1, seat: "p1" | "p2" = "p1"): SlingView => {
  const state = startState(seed, seat);
  return { ...core.view(run(state, 200), seat), stageAge: 200 };
};

describe("68 Sling Puck bot candidates", () => {
  it("offers direct shots through the gap, and bank shots from level 2", () => {
    const view = readyView();
    expect(allCandidates(view, false)).toHaveLength(4 * 5 * 6);
    expect(allCandidates(view, true)).toHaveLength(4 * 5 * 3 * 6);
  });

  it("leaves out pucks that are already across", () => {
    const state = place(startState(), { 0: { x: 50, y: 60 }, 1: { x: 20, y: 60 } });
    const view = core.view(state, "p1");
    const ids = new Set(allCandidates(view, true).map((c) => c.puck));
    expect([...ids].sort()).toEqual([2, 3]);
  });

  it("every candidate is a real pull of at least 8 units", () => {
    for (const c of allCandidates(readyView(), true)) {
      const length = Math.hypot(c.dx, c.dy);
      expect(length).toBeGreaterThanOrEqual(PULL_MIN);
      expect(length).toBeLessThanOrEqual(PULL_MAX);
    }
  });

  it("models the view's pucks with own pucks as seat 1's", () => {
    const pucks = puckModel(readyView(2, "p2"));
    expect(pucks.filter((p) => p.owner === "p1")).toHaveLength(4);
    expect(pucks.every((p) => p.vx === 0 && p.vy === 0)).toBe(true);
  });
});

describe("68 Sling Puck bot sims and scores", () => {
  it("tries a flick on a copy and leaves the view alone", () => {
    const view = readyView();
    const before = JSON.stringify(view);
    const candidate = allCandidates(view, false)[10];
    if (candidate === undefined) throw new Error("no candidate");
    const after = tryFlick(view, candidate, makeRng(1));
    expect(JSON.stringify(view)).toBe(before);
    expect(after).toHaveLength(8);
    expect(after.every((p) => p.vx === 0 && p.vy === 0)).toBe(true);
    expect(
      after.some((p, i) => p.x !== puckModel(view)[i]?.x || p.y !== puckModel(view)[i]?.y),
    ).toBe(true);
  });

  it("a cancelled pull moves nothing", () => {
    const view = readyView();
    const after = tryFlick(view, { puck: 0, dx: 0, dy: 3 }, makeRng(1));
    expect(after.map((p) => [p.x, p.y])).toEqual(puckModel(view).map((p) => [p.x, p.y]));
  });

  it("values own pucks across, penalises the rival's, and level 3 rewards knocking one back", () => {
    const view = readyView();
    const base = puckModel(view);
    const ownAcross = base.map((p) => (p.id === 0 ? { ...p, y: 60 } : p));
    expect(scoreAfter(view, ownAcross, 2)).toBeGreaterThan(scoreAfter(view, base, 2));
    const rivalAcross = base.map((p) => (p.owner === "p2" && p.id === 4 ? { ...p, y: 120 } : p));
    expect(scoreAfter(view, rivalAcross, 2)).toBeLessThan(scoreAfter(view, base, 2));
    const before = { ...view, across: { p1: 0, p2: 1 } };
    expect(scoreAfter(before, base, 3)).toBeGreaterThan(scoreAfter(before, base, 2));
    const lined = base.map((p) => (p.id === 0 ? { ...p, x: 50, y: 95 } : p));
    expect(scoreAfter(view, lined, 2)).toBeGreaterThan(
      scoreAfter(
        view,
        base.map((p) => (p.id === 0 ? { ...p, x: 10, y: 95 } : p)),
        2,
      ),
    );
  });
});

describe("68 Sling Puck bot errors", () => {
  it("blurs the pull but always leaves a real pull", () => {
    const rng = makeRng(4);
    for (const level of BOT_LEVELS) {
      for (let i = 0; i < 200; i += 1) {
        const out = blurPull({ puck: 1, dx: 0, dy: PULL_MIN }, level, rng);
        const length = Math.hypot(out.dx, out.dy);
        expect(length).toBeGreaterThanOrEqual(PULL_MIN);
        expect(length).toBeLessThanOrEqual(PULL_MAX + 1e-9);
        expect(out.puck).toBe(1);
      }
    }
  });

  it("harder levels blur less", () => {
    const spread = (level: 1 | 2 | 3) => {
      const rng = makeRng(9);
      let worst = 0;
      for (let i = 0; i < 400; i += 1) {
        const out = blurPull({ puck: 0, dx: 0, dy: 30 }, level, rng);
        worst = Math.max(worst, Math.abs(Math.atan2(out.dx, out.dy)));
      }
      return worst;
    };
    expect(spread(1)).toBeGreaterThan(spread(2));
    expect(spread(2)).toBeGreaterThan(spread(3));
    expect(spread(3)).toBeLessThan((3 * Math.PI) / 180);
  });
});

describe("68 Sling Puck bot behaviour", () => {
  it("waits while thinking and when it cannot act", () => {
    const bot = createSlingBot();
    const fresh = core.view(startState(), "p1");
    for (const level of BOT_LEVELS) {
      expect(
        bot.pick({ ...fresh, stageAge: SLING_THINK_TICKS[level] - 1 }, makeRng(1), level),
      ).toBeNull();
    }
    expect(bot.pick({ ...readyView(1, "p2"), yourTurn: false }, makeRng(1), 3)).toBeNull();
    expect(bot.pick({ ...readyView(), stage: "slide" }, makeRng(1), 3)).toBeNull();
  });

  it("aims first, then releases the pull it holds", () => {
    const bot = createSlingBot();
    const rng = makeRng(3);
    const state = startState(6);
    const view = { ...core.view(state, "p1"), stageAge: 200 };
    const aim = bot.pick(view, rng, 2);
    expect(aim?.type).toBe("aim");
    const held = send(state, "p1", aim as never);
    expect(bot.pick({ ...core.view(held, "p1"), stageAge: 201 }, rng, 2)).toEqual({
      type: "release",
    });
  });

  it("keeps its plan for a flick, plans again for the next and after a reset", () => {
    const bot = createSlingBot();
    const rng = makeRng(2);
    const view = readyView(3);
    const first = bot.pick(view, rng, 2);
    expect(bot.pick(view, rng, 2)).toBe(first);
    expect(bot.pick({ ...view, flickNo: view.flickNo + 1 }, rng, 2)).not.toBe(first);
    bot.reset?.();
    expect(bot.pick(view, rng, 2)).not.toBe(first);
  });

  it.each(BOT_LEVELS)("level %i only sends actions the rules accept, from either seat", (level) => {
    const bot = createSlingBot();
    const rng = makeRng(level);
    for (const [seed, seat] of [
      [1, "p1"],
      [2, "p2"],
      [3, "p1"],
      [4, "p2"],
    ] as const) {
      bot.reset?.();
      const state = startState(seed, seat);
      const view = { ...core.view(state, seat), stageAge: 200 };
      const aim = bot.pick(view, rng, level);
      expect(aim).not.toBeNull();
      expect(core.isLegal(state, seat, aim as never)).toBe(true);
      const held = send(state, seat, aim as never);
      const release = bot.pick({ ...core.view(held, seat), stageAge: 201 }, rng, level);
      expect(core.isLegal(held, seat, release as never)).toBe(true);
      expect(send(held, seat, release as never).stage).toBe("slide");
    }
  });

  it.each(
    BOT_LEVELS,
  )("level %i plays a run of flicks through the runner without a refusal", (level) => {
    const runner = createMatchRunner({ core, seed: level + 20, mode: "bot", level, makeRng });
    runner.begin();
    const player = createSlingBot();
    const rng = makeRng(level + 100);
    let guard = 0;
    while (runner.state().match.phase !== "match-end" && guard < 100_000) {
      const { game, match } = runner.state();
      if (match.phase === "playing" && game !== null && core.actor(game) === "p1") {
        const action = player.pick(core.view(game, "p1"), rng, level);
        if (action) expect(runner.submit("p1", action)).toBe(true);
      }
      runner.tick();
      guard += 1;
    }
    expect(runner.state().match.phase).toBe("match-end");
  });

  it("a hard bot brings pucks across with its first flicks", () => {
    let across = 0;
    for (let seed = 1; seed <= 12; seed += 1) {
      const state = startState(seed);
      const bot = createSlingBot();
      const view = { ...core.view(state, "p1"), stageAge: 200 };
      const action = bot.pick(view, makeRng(seed), 3);
      const after = flick(state, action as never);
      across += core.view(after, "p1").across.p1;
    }
    expect(across).toBeGreaterThanOrEqual(8);
  });

  it("flicks the puck it aimed with, from a state it can see", () => {
    const state = place(startState(), { 0: { x: 50, y: 100 } });
    const view = { ...core.view(state, "p1"), stageAge: 200 };
    const action = createSlingBot().pick(view, makeRng(1), 3);
    expect(action).toMatchObject({ type: "aim" });
    expect(pullBack(0, 1).type).toBe("aim");
  });

  it("the shared bot instance is the core's bot", () => {
    expect(core.bot).toBe(slingBot);
  });
});
