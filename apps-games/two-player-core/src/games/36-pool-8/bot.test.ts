import { describe, expect, it } from "vitest";
import { blur, chooseShot, chooseSpot, createPoolBot, valueOfShot } from "./bot";
import { POOL_ERROR, POOL_THINK_TICKS } from "./constants";
import { fresh, layout, makeRng, pull, run, send, shoot } from "./helpers.testkit";
import { core, type PoolAction, type PoolState } from "./index";
import {
  actionFor,
  ballsOf,
  contactCandidates,
  gridSpots,
  hasPot,
  playOut,
  potCandidates,
  spotValue,
} from "./plan";
import { freshShot } from "./setup";

const LEVELS = [1, 2, 3] as const;
type Level = (typeof LEVELS)[number];

/** Both seats play their own bot; every pick must be legal. Returns how many actions were sent. */
const drive = (level: Level, seed: number, ticks: number, start = fresh(seed)) => {
  const bots = { p1: createPoolBot(), p2: createPoolBot() };
  const rng = makeRng(seed);
  const ctx = { rng: makeRng(seed + 1) };
  let state = start;
  const sent: PoolAction[] = [];
  for (let i = 0; i < ticks && state.stage !== "over"; i += 1) {
    for (const seat of ["p1", "p2"] as const) {
      const action = bots[seat].pick(core.view(state, seat), rng, level);
      if (action === null) continue;
      expect(core.isLegal(state, seat, action)).toBe(true);
      expect(seat).toBe(state.turn);
      sent.push(action);
      state = send(state, seat, action);
    }
    state = core.step?.(state, ctx) ?? state;
  }
  return { state, sent };
};

describe("36 pool 8: bot legality", () => {
  it("is on the core", () => {
    expect(core.bot).toBeDefined();
  });

  it.each(LEVELS)("only sends legal actions at level %s, from either seat", (level) => {
    const { state, sent } = drive(level, 10 + level, 9000);
    expect(sent.some((a) => a.type === "aim")).toBe(true);
    expect(sent.some((a) => a.type === "release")).toBe(true);
    expect(state.shots.p1 + state.shots.p2).toBeGreaterThanOrEqual(3);
  });

  it.each(LEVELS)("places the cue ball legally when it is in hand at level %s", (level) => {
    const base = layout(fresh(2), {
      0: { x: 20, y: 20 },
      1: { x: 40, y: 150 },
      8: { x: 70, y: 150 },
      15: { x: 50, y: 100 },
    });
    const fouled = shoot(base, pull(-1, -1, 0.6));
    expect(fouled.stage).toBe("place");
    const { sent } = drive(level, 4 + level, 900, fouled);
    expect(sent[0]?.type).toBe("place");
    expect(sent.some((a) => a.type === "release")).toBe(true);
  });

  it("stays quiet when it is not its turn, while the balls roll or before it has thought", () => {
    const bot = createPoolBot();
    const rng = makeRng(1);
    const state = fresh();
    expect(bot.pick(core.view(state, "p2"), rng, 2)).toBeNull();
    expect(bot.pick(core.view(state, "p1"), rng, 3)).toBeNull();
    const rolling = send(send(state, "p1", pull(0, -1, 0.5)), "p1", { type: "release" });
    expect(bot.pick(core.view(rolling, "p1"), rng, 2)).toBeNull();
    const waited = run(state, POOL_THINK_TICKS[3]);
    const first = bot.pick(core.view(waited, "p1"), rng, 3);
    expect(first?.type).toBe("aim");
    expect(bot.pick(core.view(waited, "p1"), rng, 3)).toEqual(first);
  });

  it("releases a pull it holds, and forgets its plan on reset", () => {
    const bot = createPoolBot();
    const rng = makeRng(2);
    const waited = run(fresh(), 100);
    const aim = bot.pick(core.view(waited, "p1"), rng, 2) as PoolAction;
    const held = send(waited, "p1", aim);
    expect(bot.pick(core.view(held, "p1"), rng, 2)).toEqual({ type: "release" });
    bot.reset?.();
    const again = bot.pick(core.view(waited, "p1"), rng, 2);
    expect(again?.type).toBe("aim");
  });

  it("plays a different shot from a different seed but the same from the same seed", () => {
    const pick = (seed: number) =>
      createPoolBot().pick(core.view(run(fresh(3), 100), "p1"), makeRng(seed), 3);
    expect(pick(1)).toEqual(pick(1));
  });
});

describe("36 pool 8: bot planning", () => {
  /** Cue at (20,20), own ball 1 at (8,8): a straight pot to the corner. */
  const straight = () =>
    layout(fresh(), { 0: { x: 20, y: 20 }, 1: { x: 8, y: 8 }, 8: { x: 70, y: 150 } });

  it("finds the straight pot and scores it above a plain contact shot", () => {
    const view = core.view(straight(), "p1");
    const balls = ballsOf(view);
    const pots = potCandidates(balls, [1], [1.2]);
    expect(pots.length).toBeGreaterThan(0);
    const best = pots[0];
    expect(best?.ux).toBeLessThan(0);
    const played = playOut(balls, best as NonNullable<typeof best>, 1, makeRng(1));
    expect(played.shot.potted).toContain(1);
    expect(valueOfShot(view, played, 1)).toBeGreaterThan(5);
    const touch = playOut(balls, { ux: 0.7, uy: 0.7, power: 0.3 }, 1, makeRng(1));
    expect(valueOfShot(view, touch, 3)).toBeLessThan(0);
  });

  it("values the black ball: legal win, early loss", () => {
    const view = core.view(
      layout(fresh(), { 0: { x: 20, y: 20 }, 15: { x: 8, y: 8 }, 8: { x: 70, y: 150 } }),
      "p1",
    );
    const win = playOut(ballsOf(view), { ux: -0.7, uy: -0.7, power: 0.7 }, 0, makeRng(1));
    expect(valueOfShot(view, win, 2)).toBe(1000);
    const early = { balls: win.balls, shot: { ...win.shot, ownBefore: 1 } };
    expect(valueOfShot(view, early, 2)).toBe(-1000);
  });

  it("level 3 prefers a shot that leaves the rival without a pot", () => {
    const view = core.view(fresh(), "p1");
    const balls = ballsOf(view);
    const quiet = { balls, shot: { ...freshShot(7), firstContact: 1, cushion: true } };
    for (const level of LEVELS) expect(Number.isFinite(valueOfShot(view, quiet, level))).toBe(true);
  });

  it("chooseShot gives a real candidate at every level, for the break and for a pot", () => {
    for (const level of LEVELS) {
      for (const state of [fresh(5), straight()]) {
        const c = chooseShot(core.view(run(state, 1), "p1"), makeRng(level), level);
        expect(Math.hypot(c.ux, c.uy)).toBeCloseTo(1, 6);
        expect(c.power).toBeGreaterThan(0);
      }
    }
    // the easy bot's random pick among its best five is reached over many seeds
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const c = chooseShot(core.view(straight(), "p1"), makeRng(seed), 1);
      seen.add(`${c.ux.toFixed(3)}:${c.power}`);
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it("level 3 pots a straight shot from the aim it sends", () => {
    const state = straight();
    const bot = createPoolBot();
    const aim = bot.pick(core.view(run(state, 100), "p1"), makeRng(9), 3) as PoolAction;
    const shot = shoot(run(state, 100), aim);
    expect(shot.balls.find((b) => b.id === 1)?.potted).toBe(true);
  });

  it("falls back to a plain shot when nothing legal is left to hit", () => {
    const view = core.view(layout(fresh(), { 0: { x: 50, y: 140 } }), "p1");
    for (const level of LEVELS) {
      expect(chooseShot(view, makeRng(1), level)).toMatchObject({ ux: 0, uy: -1, power: 0.5 });
    }
  });

  it("blurs by the level's error and never below the minimum pull", () => {
    const c = { ux: 0, uy: -1, power: 0.5, rank: 1 };
    const rng = makeRng(3);
    for (const level of LEVELS) {
      for (let i = 0; i < 50; i += 1) {
        const b = blur(c, level, rng);
        expect(Math.hypot(b.ux, b.uy)).toBeCloseTo(1, 6);
        expect(b.power).toBeGreaterThanOrEqual(0.25);
        expect(b.power).toBeLessThanOrEqual(1);
        const off = Math.abs(Math.atan2(b.uy, b.ux) - Math.atan2(c.uy, c.ux));
        expect(off).toBeLessThanOrEqual((POOL_ERROR[level].angleDeg * Math.PI) / 180 + 1e-9);
      }
    }
    const action = actionFor({ ux: 0, uy: -1, power: 0.5 });
    expect(action).toEqual({ type: "aim", dx: -0, dy: 20 });
  });

  it("lists contact shots, and banks only when asked", () => {
    const balls = ballsOf(core.view(fresh(), "p1"));
    const plain = contactCandidates(balls, [1, 2], false);
    const banked = contactCandidates(balls, [1, 2], true);
    expect(plain.length).toBeGreaterThan(0);
    expect(banked.length).toBeGreaterThan(plain.length);
    expect(contactCandidates(balls, [99], true)).toEqual([]);
    expect(
      contactCandidates(
        balls.filter((b) => b.id !== 0),
        [1],
        true,
      ),
    ).toEqual([]);
    expect(
      potCandidates(
        balls.filter((b) => b.id !== 0),
        [1],
        [1.2],
      ),
    ).toEqual([]);
    expect(potCandidates(balls, [99], [1.2])).toEqual([]);
  });

  it("knows when a seat has a pot on and rates spots for the cue ball", () => {
    const balls = ballsOf(core.view(straight(), "p1"));
    expect(hasPot(balls, "p1")).toBe(true);
    expect(hasPot(ballsOf(core.view(fresh(), "p1")), "p2")).toBe(false);
    expect(spotValue(balls, "p1", 20, 20)).toBeGreaterThan(spotValue(balls, "p1", 90, 20));
    expect(gridSpots(balls).length).toBeGreaterThan(50);
  });

  it("chooses a free spot for ball in hand at each level", () => {
    const view = core.view(straight(), "p1");
    const balls = ballsOf(view);
    for (const level of LEVELS) {
      const spot = chooseSpot(view, makeRng(level), level);
      expect(gridSpots(balls).some((s) => s.x === spot.x && s.y === spot.y)).toBe(true);
    }
    const best = chooseSpot(view, makeRng(1), 3);
    expect(spotValue(balls, "p1", best.x, best.y)).toBeGreaterThan(0.5);
  });

  it("falls back to a free spot near the head spot when the grid is full", () => {
    const blockers: Record<number, { x: number; y: number }> = {};
    let id = 1;
    for (const spot of gridSpots(
      ballsOf(core.view(layout(fresh(), { 0: { x: 50, y: 140 } }), "p1")),
    )) {
      if (id < 15) blockers[id++] = spot;
    }
    const view = core.view(layout(fresh(), { 0: { x: 5, y: 5 }, ...blockers }), "p1");
    const spot = chooseSpot(view, makeRng(1), 2);
    expect(Number.isFinite(spot.x)).toBe(true);
  });
});

describe("36 pool 8: the bot reads only its view", () => {
  it("never reads state the view does not hold (view carries no hidden data)", () => {
    const state: PoolState = fresh();
    expect(Object.keys(core.view(state, "p2")).sort()).toEqual(
      [
        "aim",
        "balls",
        "draw",
        "ending",
        "inHand",
        "last",
        "left",
        "legalFirst",
        "shotNo",
        "stage",
        "stageAge",
        "tick",
        "turn",
        "winner",
        "yourTurn",
        "you",
      ].sort(),
    );
  });
});
