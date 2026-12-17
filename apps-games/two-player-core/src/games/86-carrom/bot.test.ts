import { describe, expect, it } from "vitest";
import { BOT_LEVELS, type BotLevel } from "../../bot/types";
import { createMatchRunner } from "../../match/runner";
import {
  blurShot,
  candidatesFor,
  carromBot,
  chooseShot,
  createCarromBot,
  positionValue,
} from "./bot";
import {
  BASE_LEFT,
  BASE_RIGHT,
  BOT_CANDIDATES,
  BOT_THINK_TICKS,
  PULL_MAX,
  PULL_MIN,
  QUEEN_ID,
} from "./constants";
import { downed, idsOf, judged, makeRng, only, run, send, startState } from "./fixtures";
import { core } from "./index";
import { mirrorModel, modelFromView, playShot, pocketDistance } from "./model";
import { pullFor, type Shot, shotPool, straightShots } from "./plan";
import { launchFromPull } from "./rules";
import type { CarromState } from "./types";

const levels = [1, 2, 3] as const;

const modelOf = (state: CarromState, seat: "p1" | "p2" = "p1") =>
  modelFromView(core.view(state, seat));

describe("86 Carrom bot model", () => {
  it("sees its own pucks as seat 1's, whichever seat it sits in", () => {
    for (const seat of ["p1", "p2"] as const) {
      const model = modelOf(startState(1, seat), seat);
      expect(model.pieces.filter((p) => p.owner === "p1")).toHaveLength(9);
      expect(model.pieces.filter((p) => p.owner === "p2")).toHaveLength(9);
      expect(model.pieces[QUEEN_ID]?.owner).toBeNull();
      expect(model.striker).toMatchObject({ x: 50, y: 84 });
      expect(model.turn).toBe("p1");
    }
  });

  it("turns seat 2's view upright, so its own pieces sit where seat 1's would", () => {
    const state = startState(1, "p2");
    const model = modelOf(state, "p2");
    const view = core.view(state, "p2");
    expect(model.pieces[3]).toMatchObject({ x: view.pieces[3]?.x, y: view.pieces[3]?.y });
  });

  it("maps the queen's owner and the strike counts into its own frame", () => {
    const state = {
      ...startState(1, "p2"),
      queen: { status: "pending" as const, by: "p2" as const },
      strikes: { p1: 4, p2: 7 },
    };
    const model = modelOf(state, "p2");
    expect(model.queen).toEqual({ status: "pending", by: "p1" });
    expect(model.strikes).toEqual({ p1: 7, p2: 4 });
    const rival = modelOf({ ...state, queen: { status: "covered", by: "p1" } }, "p2");
    expect(rival.queen.by).toBe("p2");
    const none = modelOf({ ...state, striker: null }, "p2");
    expect(none.striker).toBeNull();
  });

  it("mirrors a position for the rival: owners swapped, board turned", () => {
    const model = modelOf(startState());
    const mirror = mirrorModel({ ...model, queen: { status: "covered", by: "p1" } });
    expect(mirror.pieces[1]).toMatchObject({ owner: "p2", x: 100 - (model.pieces[1]?.x ?? 0) });
    expect(mirror.queen).toEqual({ status: "covered", by: "p2" });
    expect(mirrorModel(model).queen.by).toBeNull();
    expect(mirror.striker).toBeNull();
  });

  it("measures the distance to the nearest pocket", () => {
    expect(pocketDistance({ x: 3, y: 4 })).toBe(5);
    expect(pocketDistance({ x: 97, y: 96 })).toBe(5);
  });
});

describe("86 Carrom bot shot pool", () => {
  const model = modelOf(startState());
  const own = model.pieces.filter((p) => p.owner === "p1");

  it("builds real pulls on the baseline, best geometry first", () => {
    const pool = shotPool(model.pieces, own, 84, true);
    expect(pool.length).toBeGreaterThan(200);
    for (const shot of pool) {
      const length = Math.hypot(shot.dx, shot.dy);
      expect(length).toBeGreaterThanOrEqual(PULL_MIN);
      expect(length).toBeLessThanOrEqual(PULL_MAX + 1e-9);
      expect(shot.x).toBeGreaterThanOrEqual(BASE_LEFT);
      expect(shot.x).toBeLessThanOrEqual(BASE_RIGHT);
      expect(launchFromPull(shot.dx, shot.dy)).not.toBeNull();
    }
  });

  it("adds bank shots from level 2", () => {
    expect(shotPool(model.pieces, own, 84, true).length).toBeGreaterThan(
      shotPool(model.pieces, own, 84, false).length,
    );
  });

  it("can be pinned to one place on the baseline", () => {
    const pool = shotPool(model.pieces, own, 84, false, 60);
    expect(new Set(pool.map((s) => s.x))).toEqual(new Set([60]));
  });

  it("offers straight shots at a target when no cut works", () => {
    const shots = straightShots(model.pieces, own.slice(0, 2), 84);
    expect(shots.length).toBe(7 * 2 * 3);
    expect(straightShots(model.pieces, own.slice(0, 1), 84, 50).every((s) => s.x === 50)).toBe(
      true,
    );
  });

  it("works out a pull inside the pull range for any speed", () => {
    expect(Math.hypot(pullFor({ x: 0, y: -1 }, 1).dx, pullFor({ x: 0, y: -1 }, 1).dy)).toBeCloseTo(
      PULL_MIN + 0.5,
      6,
    );
    expect(pullFor({ x: 0, y: -1 }, 9999).dy).toBe(PULL_MAX);
    expect(pullFor({ x: 1, y: 0 }, 105).dx).toBeCloseTo(-PULL_MAX / 2, 6);
  });
});

describe("86 Carrom bot candidates per level", () => {
  const pool: Shot[] = Array.from({ length: 800 }, (_, i) => ({
    x: 22 + (i % 50),
    dx: 0,
    dy: 10 + (i % 20),
  }));

  it("tries 10, 40 and 100 shots", () => {
    for (const level of levels) {
      expect(candidatesFor(pool, level, makeRng(1))).toHaveLength(BOT_CANDIDATES[level]);
    }
  });

  it("hard takes the front of the pool, easy draws from a wider front", () => {
    expect(candidatesFor(pool, 3, makeRng(1))).toEqual(pool.slice(0, 100));
    const easy = candidatesFor(pool, 1, makeRng(1));
    expect(easy.every((s) => pool.slice(0, 60).includes(s))).toBe(true);
    const medium = candidatesFor(pool, 2, makeRng(1));
    expect(medium.slice(0, 28)).toEqual(pool.slice(0, 28));
  });

  it("returns what there is when the pool is small", () => {
    expect(candidatesFor(pool.slice(0, 5), 3, makeRng(1))).toHaveLength(5);
    expect(candidatesFor([], 1, makeRng(1))).toEqual([]);
  });
});

describe("86 Carrom bot blur", () => {
  it("keeps every blurred pull a real one", () => {
    const rng = makeRng(3);
    for (const level of levels) {
      for (let i = 0; i < 50; i += 1) {
        const blurred = blurShot({ x: 50, dx: 0, dy: PULL_MIN + 1 }, level, rng);
        const length = Math.hypot(blurred.dx, blurred.dy);
        expect(length).toBeGreaterThanOrEqual(PULL_MIN);
        expect(length).toBeLessThanOrEqual(PULL_MAX + 1e-9);
      }
    }
  });

  it("errs by more at the lower levels", () => {
    const spread = (level: BotLevel): number => {
      const rng = makeRng(9);
      let total = 0;
      for (let i = 0; i < 300; i += 1) {
        const b = blurShot({ x: 50, dx: 0, dy: 30 }, level, rng);
        total += Math.abs(Math.atan2(b.dx, b.dy));
      }
      return total / 300;
    };
    expect(spread(1)).toBeGreaterThan(spread(2));
    expect(spread(2)).toBeGreaterThan(spread(3));
  });
});

describe("86 Carrom bot values", () => {
  const base = startState();
  const mine = idsOf(base, "p1");
  const settled = (ids: number[], strikerDown = false) => {
    const model = modelOf(base);
    return judged(model, ids, strikerDown);
  };

  it("prizes a win and fears a loss", () => {
    expect(positionValue({ ...settled([]), winner: "p1" }, 3)).toBe(1000);
    expect(positionValue({ ...settled([]), winner: "p2" }, 3)).toBe(-1000);
    expect(positionValue({ ...settled([]), last: null }, 3)).toBe(0);
  });

  it("likes own pucks, dislikes rival pucks and fouls", () => {
    const pot = positionValue(settled([mine[0] as number]), 1);
    const nothing = positionValue(settled([]), 1);
    const gift = positionValue(settled([idsOf(base, "p2")[0] as number]), 1);
    const foul = positionValue(settled([], true), 1);
    expect(pot).toBeGreaterThan(nothing);
    expect(nothing).toBeGreaterThan(gift);
    expect(nothing).toBeGreaterThan(foul);
  });

  it("values the queen by how far she got", () => {
    const covered = positionValue(settled([QUEEN_ID, mine[0] as number]), 2);
    const pending = positionValue(
      judged(downed(modelOf(base), [mine[1] as number]), [QUEEN_ID]),
      2,
    );
    const returned = positionValue(settled([QUEEN_ID]), 2);
    expect(covered).toBeGreaterThan(pending);
    expect(pending).toBeGreaterThan(returned - 1);
    expect(returned).toBeLessThan(0);
  });

  it("looks at what is left near a pocket from level 2 on", () => {
    const near = {
      ...settled([]),
      pieces: settled([]).pieces.map((p) => (p.id === 11 ? { ...p, x: 8, y: 8 } : p)),
    };
    expect(positionValue(near, 3)).toBeLessThan(positionValue(near, 2));
    expect(positionValue(near, 2)).toBeLessThan(positionValue(near, 1));
    const own = {
      ...settled([]),
      pieces: settled([]).pieces.map((p) => (p.id === 1 ? { ...p, x: 8, y: 8 } : p)),
    };
    expect(positionValue(own, 2)).toBeGreaterThan(positionValue(own, 1));
  });
});

describe("86 Carrom bot chooses legal strikes", () => {
  it("plays a pull, a slide and a stand that the rules accept, at every level and from both seats", () => {
    for (const seat of ["p1", "p2"] as const) {
      const state = startState(5, seat);
      for (const level of levels) {
        const shot = chooseShot(core.view(state, seat), makeRng(level), level, null);
        const length = Math.hypot(shot.dx, shot.dy);
        expect(length).toBeGreaterThanOrEqual(PULL_MIN);
        expect(length).toBeLessThanOrEqual(PULL_MAX + 1e-9);
        expect(shot.x).toBeGreaterThanOrEqual(BASE_LEFT);
        expect(shot.x).toBeLessThanOrEqual(BASE_RIGHT);
      }
    }
  });

  it("stays on the striker's place when it has already been set", () => {
    const state = send(startState(), "p1", { type: "slide", x: 0.8 });
    const shot = chooseShot(
      { ...core.view({ ...state, stage: "aim" }, "p1") },
      makeRng(2),
      2,
      state.striker?.x ?? 0,
    );
    expect(shot.x).toBeCloseTo(state.striker?.x ?? 0, 6);
  });

  it("falls back to a short straight pull when there is nothing to aim at", () => {
    const empty = only(startState(), {});
    const shot = chooseShot(core.view(empty, "p1"), makeRng(1), 3, null);
    expect(shot).toEqual({ x: 50, dx: 0, dy: PULL_MIN + 1 });
  });

  it("aims at the queen only from level 2 and only once a puck of its own is down", () => {
    const lone = only(startState(), {
      [QUEEN_ID]: { x: 50, y: 50 },
      1: { x: 30, y: 70 },
      2: { x: 70, y: 70 },
    });
    const none = chooseShot(core.view(lone, "p1"), makeRng(1), 1, null);
    expect(none.dy).toBeGreaterThan(0);
    const only2 = downed(lone, []);
    expect(chooseShot(core.view(only2, "p1"), makeRng(1), 2, null).dy).toBeGreaterThan(0);
  });

  it("finds a free pot: a puck on a diagonal near a pocket", () => {
    const board = only(startState(), {
      1: { x: 20, y: 20 },
      2: { x: 60, y: 70 },
      3: { x: 70, y: 75 },
    });
    const shot = chooseShot(core.view(board, "p1"), makeRng(4), 3, null);
    const model = modelOf(board);
    const result = playShot(
      model,
      shot.x,
      shot.dx,
      shot.dy,
      makeRng(4),
      { dt: 1 / 60, substeps: 2 },
      900,
    );
    expect(result.last?.own).toBeGreaterThanOrEqual(1);
  });
});

describe("86 Carrom bot as a player", () => {
  it("waits out its think time, then slides, pulls and lets go", () => {
    for (const level of levels) {
      const bot = createCarromBot();
      let state = startState(2, "p1");
      const view = () => core.view(state, "p1");
      expect(bot.pick(view(), makeRng(1), level)).toBeNull();
      state = run(state, BOT_THINK_TICKS[level]);
      const first = bot.pick(view(), makeRng(1), level);
      expect(first?.type).toBe("slide");
      expect(core.isLegal(state, "p1", first as never)).toBe(true);
      state = send(state, "p1", first as never);
      const second = bot.pick(view(), makeRng(1), level);
      expect(second?.type).toBe("aim");
      expect(core.isLegal(state, "p1", second as never)).toBe(true);
      state = send(state, "p1", second as never);
      expect(bot.pick(view(), makeRng(1), level)).toEqual({ type: "release" });
      state = send(state, "p1", { type: "release" });
      expect(state.stage).toBe("roll");
      expect(bot.pick(view(), makeRng(1), level)).toBeNull();
    }
  });

  it("does nothing out of turn, in the roll, the beat or after the end", () => {
    const bot = createCarromBot();
    const state = startState();
    expect(bot.pick(core.view(state, "p2"), makeRng(1), 2)).toBeNull();
    for (const stage of ["roll", "beat", "over"] as const) {
      expect(bot.pick(core.view({ ...state, stage }, "p1"), makeRng(1), 2)).toBeNull();
    }
  });

  it("plans once per strike and again for the next", () => {
    const bot = createCarromBot();
    let state = run(startState(3), BOT_THINK_TICKS[1]);
    expect(bot.pick(core.view(state, "p1"), makeRng(1), 1)?.type).toBe("slide");
    const a = bot.pick(core.view(state, "p1"), makeRng(1), 1);
    const b = bot.pick(core.view(state, "p1"), makeRng(99), 1);
    expect(a?.type).toBe("aim");
    expect(b).toEqual(a);
    state = { ...state, strikes: { p1: 1, p2: 0 } };
    const c = bot.pick(core.view(state, "p1"), makeRng(5), 1);
    expect(c?.type).toBe("slide");
  });

  it("forgets its plan on reset", () => {
    const bot = createCarromBot();
    const state = run(startState(3), 100);
    const a = bot.pick(core.view(state, "p1"), makeRng(1), 1);
    bot.reset?.();
    const b = bot.pick(core.view(state, "p1"), makeRng(77), 1);
    expect(a?.type).toBe("slide");
    expect(b?.type).toBe("slide");
  });

  it("aims from where the striker already stands when the slide stage has passed", () => {
    const bot = createCarromBot();
    const state = run(startState(3), 500);
    expect(state.stage).toBe("aim");
    const action = bot.pick(core.view(state, "p1"), makeRng(1), 2);
    expect(action?.type).toBe("aim");
    expect(core.isLegal(state, "p1", action as never)).toBe(true);
  });

  it("is the bot the core ships with, and acts for seat 2 in a bot match", () => {
    expect(core.bot).toBe(carromBot);
    for (const level of BOT_LEVELS) {
      const runner = createMatchRunner({ core, seed: 21, mode: "bot", level, makeRng });
      runner.begin();
      for (let i = 0; i < 180 + 60 * 40 && runner.state().game?.strikes.p2 === 0; i += 1) {
        const game = runner.state().game;
        if (
          runner.state().match.phase === "playing" &&
          game?.turn === "p1" &&
          game.stage === "slide"
        ) {
          runner.submit("p1", { type: "aim", dx: 0, dy: 12 });
          runner.submit("p1", { type: "release" });
        }
        runner.tick();
      }
      expect(runner.state().game?.strikes.p2).toBeGreaterThan(0);
      expect(runner.log().some((entry) => entry.bot && entry.seat === "p2")).toBe(true);
    }
  });
});
