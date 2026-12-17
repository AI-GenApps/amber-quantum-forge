import type { Rng } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import { createMatchRunner } from "../../match/runner";
import { createCourtBot, delayedReading } from "./bot";
import { PLAYER_X } from "./constants";
import { advanceBall, servedBall } from "./flight";
import { fresh, makeRng, rally } from "./helpers.testkit";
import { core } from "./index";
import {
  advanceBy,
  aimOffset,
  COURT_LEVELS,
  centreFor,
  committedCentre,
  contactX,
  FAULT,
  MAX_FLIGHT,
  OFFSET_CHOICES,
  predictArrival,
  REACH_TOP,
  shotValue,
} from "./plan";
import { viewOf } from "./rules";
import type { Ball, CourtState, CourtView } from "./types";

const view = (state: CourtState, seat: "p1" | "p2" = "p2"): CourtView => viewOf(state, seat);
const ball = (x: number, y: number, vx = 0, vy = 0): Ball => ({ x, y, vx, vy });
const calm = { float: () => 0, chance: () => false } as unknown as Rng;

describe("24 court hop bot: legality", () => {
  it.each(BOT_LEVELS)("level %i only taps when a player could", (level) => {
    const bot = createCourtBot();
    const runner = createMatchRunner({ core, seed: level, mode: "bot", level, makeRng });
    runner.begin();
    const rng = makeRng(level + 10);
    let taps = 0;
    for (let i = 0; i < 12000 && runner.state().match.phase !== "match-end"; i += 1) {
      const { game, match } = runner.state();
      if (match.phase === "playing" && game) {
        const action = bot.pick(core.view(game, "p1"), rng, level);
        if (action !== null) {
          expect(action).toEqual({ type: "jump" });
          expect(core.isLegal(game, "p1", action)).toBe(true);
          expect(runner.submit("p1", action)).toBe(true);
          taps += 1;
        }
      }
      runner.tick();
    }
    expect(taps).toBeGreaterThan(0);
    expect(runner.log().some((entry) => entry.bot)).toBe(true);
  });

  it("never taps during the serve pause and forgets the last ball on reset", () => {
    const bot = createCourtBot();
    expect(bot.pick(view(fresh()), makeRng(1), 3)).toBeNull();
    bot.reset?.();
    expect(bot.pick(view(fresh()), makeRng(1), 2)).toBeNull();
  });

  it("never taps while its racket is up or recovering", () => {
    const bot = createCourtBot();
    const state = rally(ball(60, 20, 60, 0), {
      lastHitter: "p1",
      jumps: { p1: { air: 0, recover: 0 }, p2: { air: 10, recover: 0 } },
    });
    for (let i = 0; i < 80; i += 1) {
      expect(bot.pick(view({ ...state, tick: i }), calm, 3)).toBeNull();
    }
  });

  it("reads only its view: the bot is asked with the view and nothing else", () => {
    const bot = createCourtBot();
    expect(bot.pick.length).toBe(3);
  });
});

describe("24 court hop bot: planning", () => {
  it("jumps so the racket meets a high ball and returns it", () => {
    const rng = makeRng(2);
    for (const level of [3, 2] as const) {
      const bot = createCourtBot();
      let state = rally(ball(100, 60, 50, 0), { lastHitter: "p1" });
      for (let i = 0; i < 90 && state.lastHitter === "p1"; i += 1) {
        const action = bot.pick(view(state), rng, level);
        if (action) {
          expect(core.isLegal(state, "p2", action)).toBe(true);
          state = core.apply(state, "p2", action, { rng });
        }
        state = core.step?.(state, { rng }) ?? state;
      }
      expect(state.lastHitter).toBe("p2");
      expect(state.hits).toBe(1);
    }
  });

  it("predicts when and how high the ball reaches the racket column", () => {
    const arrival = predictArrival(servedBall("p1"), "p2");
    expect(arrival).not.toBeNull();
    let now = servedBall("p1");
    for (let i = 0; i < (arrival?.steps ?? 0); i += 1) now = advanceBall(now);
    expect(now.x).toBeGreaterThanOrEqual(contactX("p2"));
    expect(now.y).toBeCloseTo(arrival?.y ?? -1, 9);
    expect(contactX("p1")).toBe(PLAYER_X.p1 + 7);
    expect(contactX("p2")).toBe(PLAYER_X.p2 - 7);
    expect(predictArrival(advanceBy(servedBall("p1"), 3), "p2")?.steps).toBe(
      (arrival?.steps ?? 0) - 3,
    );
  });

  it("predicts nothing for a ball moving away, one that drops at the net or one that leaves the court", () => {
    expect(predictArrival(servedBall("p1"), "p1")).toBeNull();
    expect(predictArrival(ball(70, 3, 100, 0), "p2")).toBeNull();
    expect(predictArrival(ball(100, 30, 200, 0), "p2")?.steps).toBeGreaterThan(0);
    expect(predictArrival(ball(100, 30, 0.0001, 0), "p2")).toBeNull();
    expect(predictArrival(ball(140, 10, 50, 0), "p2")).toBeNull();
    expect(predictArrival(ball(20, 10, -50, 0), "p1")).toBeNull();
    expect(MAX_FLIGHT).toBeGreaterThan(100);
  });

  it("works out where a jumping or recovering rival's racket is", () => {
    expect(committedCentre({ air: 0, recover: 0 }, 5)).toBeNull();
    expect(committedCentre({ air: 0, recover: 6 }, 5)).toBe(10);
    expect(committedCentre({ air: 0, recover: 6 }, 6)).toBeNull();
    expect(committedCentre({ air: 10, recover: 0 }, 11)).toBeCloseTo(44, 6);
    expect(committedCentre({ air: 30, recover: 0 }, 15)).toBe(10);
    expect(committedCentre({ air: 30, recover: 0 }, 40)).toBeNull();
  });

  it("never plans a racket centre below the resting racket", () => {
    expect(centreFor(5, 0)).toBe(10);
    expect(centreFor(25, 0.5)).toBeCloseTo(20.5, 9);
    expect(centreFor(20, -1)).toBe(29);
  });

  it("values a lob over a flat shot for a low ball and flags a net fault", () => {
    const state = rally(servedBall("p1"), { lastHitter: "p1" });
    const v = view(state);
    const arrival = predictArrival(state.ball, "p2");
    if (!arrival) throw new Error("no arrival");
    expect(shotValue(v, arrival, 0)).toBe(FAULT);
    expect(shotValue(v, arrival, 0.95)).toBeGreaterThan(FAULT);
    expect(REACH_TOP).toBe(53);
  });

  it("values a ball above the jump or away from a committed racket highest", () => {
    const state = rally(servedBall("p1"), {
      lastHitter: "p1",
      jumps: { p1: { air: 0, recover: 0 }, p2: { air: 0, recover: 0 } },
    });
    const free = view(state, "p1");
    const arrival = { steps: 10, y: 30 };
    const committed = view(
      { ...state, jumps: { p1: { air: 0, recover: 0 }, p2: { air: 3, recover: 0 } } },
      "p1",
    );
    const freeBest = Math.max(...OFFSET_CHOICES.map((o) => shotValue(free, arrival, o)));
    const committedBest = Math.max(...OFFSET_CHOICES.map((o) => shotValue(committed, arrival, o)));
    expect(committedBest).toBeGreaterThanOrEqual(freeBest);
  });

  it("aims by level: any contact (easy), a near-centre shot (medium), the best shot (hard)", () => {
    const state = rally(servedBall("p1"), { lastHitter: "p1" });
    const v = view(state);
    const arrival = predictArrival(state.ball, "p2");
    const rng = makeRng(4);
    for (let i = 0; i < 30; i += 1) {
      const easy = aimOffset(v, arrival, 1, rng);
      expect(Math.abs(easy)).toBeLessThanOrEqual(1);
    }
    expect(OFFSET_CHOICES).toContain(aimOffset(v, arrival, 2, rng));
    expect(OFFSET_CHOICES).toContain(aimOffset(v, arrival, 3, rng));
    expect(aimOffset(v, null, 2, rng)).toBe(0);
    expect(aimOffset(v, null, 3, rng)).toBe(0);
  });

  it("goes for the centre when the rival has just landed and the shot clears", () => {
    const high = { steps: 30, y: 33 };
    const base = rally(servedBall("p1"), { lastHitter: "p1" });
    const landed = view(
      { ...base, jumps: { p1: { air: 0, recover: 4 }, p2: { air: 0, recover: 0 } } },
      "p2",
    );
    expect(aimOffset(landed, high, 2, makeRng(1))).toBe(0);
  });

  it("lobs when nothing near the centre clears the net, even at medium", () => {
    const state = rally(servedBall("p1"), { lastHitter: "p1" });
    const arrival = predictArrival(state.ball, "p2");
    const offset = aimOffset(view(state), arrival, 2, makeRng(2));
    expect(Math.abs(offset)).toBeGreaterThan(0.6);
  });

  it("is later and less exact at easy than at hard", () => {
    expect(COURT_LEVELS[1].delay).toBeGreaterThan(COURT_LEVELS[2].delay);
    expect(COURT_LEVELS[2].delay).toBeGreaterThan(COURT_LEVELS[3].delay);
    expect(COURT_LEVELS[1].error).toBeGreaterThan(COURT_LEVELS[3].error);
    expect(COURT_LEVELS[1].lapse).toBeGreaterThan(COURT_LEVELS[3].lapse);
  });

  it("picks the newest reading that is old enough", () => {
    const readings = [
      { tick: 1, ball: ball(1, 1) },
      { tick: 5, ball: ball(5, 1) },
      { tick: 9, ball: ball(9, 1) },
    ];
    expect(delayedReading(readings, 10, 5).tick).toBe(5);
    expect(delayedReading(readings, 10, 0).tick).toBe(9);
    expect(delayedReading(readings, 10, 50).tick).toBe(1);
  });

  it("skips a ball it lapses on", () => {
    const lapse = { float: () => 0, chance: () => true } as unknown as Rng;
    const bot = createCourtBot();
    let state = rally(ball(100, 60, 50, 0), { lastHitter: "p1" });
    let taps = 0;
    for (let i = 0; i < 90; i += 1) {
      if (bot.pick(view(state), lapse, 3)) taps += 1;
      state = core.step?.(state, { rng: lapse }) ?? state;
    }
    expect(taps).toBe(0);
  });

  it("takes a low ball from the ground without a jump", () => {
    const bot = createCourtBot();
    let state = rally(servedBall("p1"), { lastHitter: "p1" });
    let taps = 0;
    for (let i = 0; i < 95; i += 1) {
      if (bot.pick(view(state), calm, 3)) taps += 1;
      state = core.step?.(state, { rng: calm }) ?? state;
    }
    expect(taps).toBe(0);
    expect(state.lastHitter).toBe("p2");
  });
});
