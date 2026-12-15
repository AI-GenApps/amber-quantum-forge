import type { Rng } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { delayedView } from "./bot";
import { CAR_LEVELS, carClashCore as core, createCarBot } from "./index";
import { CAR_SCORING, PLANS, rollout, standing, stateFromView } from "./plan";
import { drive, fresh, makeRng, send, wait, withCar } from "./testkit";
import type { CarClashView, CarState } from "./types";

/** Fifty matches run in under a minute, but a loaded machine needs room. */
const SIM_TIMEOUT = 600_000;

const viewOf = (state: CarState = fresh(), seat: "p1" | "p2" = "p1"): CarClashView =>
  core.view(state, seat);

describe("98 Car Clash bot legality", () => {
  it.each(BOT_LEVELS)("level %i only submits drive and jump taps the rules accept", (level) => {
    const bot = createCarBot();
    const runner = createMatchRunner({ core, seed: level, mode: "bot", level, makeRng });
    runner.begin();
    const rng = makeRng(level + 10);
    let actions = 0;
    let jumps = 0;
    let drives = 0;
    for (let i = 0; i < 6000 && runner.state().match.phase !== "match-end"; i += 1) {
      const { game, match } = runner.state();
      if (match.phase === "playing" && game) {
        const view = runner.view("p1");
        const action = view ? bot.pick(view, rng, level) : null;
        if (action !== null) {
          actions += 1;
          expect(core.isLegal(game, "p1", action)).toBe(true);
          expect(action.seat).toBe("p1");
          if (action.type === "jump") jumps += 1;
          else drives += 1;
          expect(runner.submit("p1", action)).toBe(true);
        }
      }
      runner.tick();
    }
    expect(actions).toBeGreaterThan(5);
    expect(drives).toBeGreaterThan(0);
    expect(jumps).toBeGreaterThan(0);
  });

  it("names its own seat when it plays the other side", () => {
    const bot = createCarBot();
    const action = bot.pick(viewOf(fresh(), "p2"), makeRng(1), 3);
    expect(action).toMatchObject({ seat: "p2" });
  });
});

describe("98 Car Clash bot behaviour", () => {
  it("does nothing when the match is over or frozen after a point, and between decisions", () => {
    const bot = createCarBot();
    const rng = makeRng(1);
    expect(bot.pick({ ...viewOf(), ended: true }, rng, 2)).toBeNull();
    expect(bot.pick({ ...viewOf(), frozen: true }, rng, 2)).toBeNull();
    expect(bot.pick({ ...viewOf(), tick: 1 }, rng, 2)).toBeNull();
    expect(bot.pick({ ...viewOf(), tick: 0 }, rng, 2)).not.toBeNull();
  });

  it("holds the drive at first and only sends a change", () => {
    const bot = createCarBot();
    const rng = makeRng(1);
    const first = bot.pick({ ...viewOf(), tick: 0 }, rng, 1);
    expect(first).toEqual({ type: "drive", seat: "p1", on: true });
    expect(bot.pick({ ...viewOf(), tick: CAR_LEVELS[1].period }, rng, 1)).toBeNull();
    bot.reset?.();
    expect(bot.pick({ ...viewOf(), tick: 0 }, makeRng(1), 1)).toEqual(first);
  });

  it("the easy bot jumps at the foot of the plank, and may flip after", () => {
    const bot = createCarBot();
    const rng = makeRng(2);
    const foot = withCar(fresh(), "p1", { x: 38, vx: 30 });
    const sent: string[] = [];
    for (let tick = 0; tick < 40; tick += 1) {
      const action = bot.pick({ ...viewOf(foot), tick }, rng, 1);
      if (action) sent.push(action.type);
    }
    expect(sent).toContain("jump");
    const keen: Rng = { ...makeRng(3), chance: () => true };
    const flipper = createCarBot();
    const taps: number[] = [];
    for (let tick = 0; tick < 60; tick += 1) {
      const action = flipper.pick({ ...viewOf(foot), tick }, keen, 1);
      if (action?.type === "jump") taps.push(tick);
    }
    expect(taps.length).toBeGreaterThanOrEqual(2);
    expect(taps[1] as number).toBeGreaterThan(taps[0] as number);
  });

  it("the easy bot also jumps at a rival that is close ahead", () => {
    const bot = createCarBot();
    const close = withCar(withCar(fresh(), "p1", { x: 20 }), "p2", { x: 40 });
    const sent: string[] = [];
    for (let tick = 0; tick < 30; tick += 1) {
      const action = bot.pick({ ...viewOf(close), tick }, makeRng(4), 1);
      if (action) sent.push(action.type);
    }
    expect(sent).toContain("jump");
  });

  it("the harder levels pick a plan from a rollout and may jump at once", () => {
    for (const level of [2, 3] as const) {
      const bot = createCarBot();
      const rng = makeRng(5);
      const drop = withCar(withCar(fresh(), "p1", { x: 110, y: 40, grounded: false }), "p2", {
        x: 110,
      });
      const sent: string[] = [];
      for (let tick = 0; tick < 60; tick += 1) {
        const action = bot.pick({ ...viewOf(drop), tick }, rng, level);
        if (action) sent.push(action.type);
      }
      expect(sent).toContain("drive");
    }
  });

  it("reads the newest view that is old enough", () => {
    const history = [10, 12, 14, 16].map((tick) => ({ ...viewOf(), tick }));
    expect(delayedView(history, 20, 6).tick).toBe(14);
    expect(delayedView(history, 20, 4).tick).toBe(16);
    expect(delayedView(history, 11, 8).tick).toBe(10);
  });

  it("gets quicker, steadier and farther-sighted with the level", () => {
    expect(CAR_LEVELS[1].delay).toBeGreaterThan(CAR_LEVELS[2].delay);
    expect(CAR_LEVELS[2].delay).toBeGreaterThan(CAR_LEVELS[3].delay - 1);
    expect(CAR_LEVELS[2].delay).toBeGreaterThanOrEqual(8);
    expect(CAR_LEVELS[3].delay).toBeGreaterThanOrEqual(8);
    expect(CAR_LEVELS[1].error).toBeGreaterThan(CAR_LEVELS[2].error);
    expect(CAR_LEVELS[2].error).toBeGreaterThan(CAR_LEVELS[3].error);
    expect(CAR_LEVELS[1].horizon).toBe(0);
    expect(CAR_LEVELS[3].horizon).toBeGreaterThan(CAR_LEVELS[2].horizon);
    expect(CAR_LEVELS[3].plans).toBeGreaterThan(CAR_LEVELS[2].plans);
    expect(CAR_LEVELS[3].plans).toBeLessThanOrEqual(PLANS.length);
    expect(CAR_SCORING[3].noise).toBeLessThan(CAR_SCORING[2].noise);
  });
});

describe("98 Car Clash bot planning", () => {
  it("rebuilds the arena from a view with the bot as seat 1", () => {
    const state = send(withCar(fresh(), "p2", { x: 100 }), "p2", drive("p2", true));
    const seen = stateFromView(viewOf(state, "p2"));
    expect(seen.cars.p1.x).toBe(40);
    expect(seen.cars.p1.facing).toBe(1);
    expect(seen.cars.p1.driving).toBe(true);
    expect(seen.cars.p2.x).toBe(110);
    expect(seen.cars.p2.facing).toBe(-1);
    expect(seen.freeze).toBe(0);
    expect(seen.winner).toBeNull();
    expect("head" in seen.cars.p1).toBe(false);
  });

  it("scores a landing on the rival's head above one that does not connect", () => {
    const drop = withCar(
      withCar(fresh(), "p1", { x: 110, y: 24, grounded: false, vy: -40 }),
      "p2",
      {
        x: 110,
      },
    );
    const view = viewOf(drop);
    const level = CAR_LEVELS[3];
    const hit = rollout(view, { drive: false, taps: [] }, level);
    expect(hit).toBeGreaterThan(900);
    const away = withCar(drop, "p1", { x: 60, y: 24, vy: -40 });
    const miss = rollout(viewOf(away), { drive: false, taps: [] }, level);
    expect(miss).toBeLessThan(hit);
    const lost = withCar(fresh(), "p1", { y: 9.4, a: Math.PI, grounded: false });
    expect(rollout(viewOf(lost), { drive: false, taps: [] }, level)).toBeLessThan(-900);
  });

  it("weighs closeness to the rival's head, danger to its own, and staying upright", () => {
    const start = stateFromView(viewOf());
    const near = withCar(fresh(), "p1", { x: 100 });
    const far = fresh();
    const closer = standing(start, stateFromView(viewOf(near)), 0);
    const farther = standing(start, stateFromView(viewOf(far)), 0);
    expect(closer).toBeGreaterThan(farther);
    const tipped = standing(start, stateFromView(viewOf(withCar(far, "p1", { a: 2 }))), 0);
    expect(tipped).toBeLessThan(farther);
    const hurt = standing(start, { ...stateFromView(viewOf(far)), hits: { p1: 0, p2: 1 } }, 10);
    const won = standing(start, { ...stateFromView(viewOf(far)), hits: { p1: 1, p2: 0 } }, 10);
    expect(hurt).toBeLessThan(-900);
    expect(won).toBeGreaterThan(900);
    const cooling = standing(start, stateFromView(viewOf(withCar(far, "p1", { headCool: 30 }))), 0);
    expect(cooling).toBeLessThan(farther);
    const squashed = withCar(withCar(far, "p1", { x: 100 }), "p2", { x: 100 });
    expect(Number.isFinite(standing(start, stateFromView(viewOf(squashed)), 0))).toBe(true);
  });

  it("waits out a rollout that never ends a point without error", () => {
    const level = CAR_LEVELS[2];
    const value = rollout(viewOf(wait(fresh(), 3)), PLANS[0] as never, level);
    expect(Number.isFinite(value)).toBe(true);
  });
});

describe("98 Car Clash bot matches", () => {
  const sim = (matches: number, level: 1 | 2 | 3, seed: number) => {
    const report = runBotMatches({
      core,
      makeRng,
      matches,
      seed,
      levels: { p1: level, p2: level },
      seatOneBot: createCarBot(),
    });
    assertBotReport(report, { minActionsPerSeat: 10 });
    return report;
  };

  it(
    "plays 50 bot-vs-bot matches without an exception, every one ending",
    () => {
      const reports = [sim(17, 1, 100), sim(17, 2, 200), sim(16, 3, 300)];
      expect(reports.reduce((sum, r) => sum + r.matches, 0)).toBe(50);
      for (const report of reports) {
        expect(report.finished).toBe(report.matches);
        expect(report.errors).toBe(0);
        expect(report.timeouts).toBe(0);
        console.log(summariseReport(report));
      }
    },
    SIM_TIMEOUT,
  );

  it(
    "plays the hard bot against the easy one with every input legal",
    () => {
      const report = runBotMatches({
        core,
        makeRng,
        matches: 6,
        seed: 40,
        levels: { p1: 3, p2: 1 },
        seatOneBot: createCarBot(),
      });
      assertBotReport(report);
      expect(report.finished).toBe(6);
    },
    SIM_TIMEOUT,
  );

  it("replays the same match from the same seed", () => {
    const play = () =>
      runBotMatches({
        core,
        makeRng,
        matches: 1,
        seed: 9,
        levels: { p1: 2, p2: 2 },
        seatOneBot: createCarBot(),
      }).records[0];
    expect(play()).toEqual(play());
  });
});
