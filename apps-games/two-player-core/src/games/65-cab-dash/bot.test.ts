import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import { createMatchRunner } from "../../match/runner";
import { canJump, createCabBot, jumpReach, PROFILES, predictedLane, swipesTo } from "./bot";
import { fresh, makeRng, swipe, wait, withCab, withRows } from "./helpers.testkit";
import { type CabAction, type CabView, core, type RowView } from "./index";

const viewAt = (
  tick: number,
  rows: readonly RowView[],
  patch: Partial<CabView["own"]> = {},
): CabView => ({
  you: "p1",
  tick,
  finish: 1200,
  own: {
    distance: 100,
    speed: 30,
    lane: 1,
    lanePos: 1,
    queued: null,
    air: 0,
    rest: 0,
    stumble: 0,
    ...patch,
  },
  rows,
  rival: { distance: 90, speed: 30 },
  winner: null,
  events: [],
});

/** Feeds the bot the same view every step from `from` to `to`; returns the last non-null action. */
const drive = (
  rows: readonly RowView[],
  level: 1 | 2 | 3,
  patch: Partial<CabView["own"]> = {},
  seed = 1,
  to = 80,
): CabAction | null => {
  const bot = createCabBot();
  const rng = makeRng(seed);
  let action: CabAction | null = null;
  for (let tick = 0; tick <= to && action === null; tick += 1) {
    action = bot.pick(viewAt(tick, rows, patch), rng, level);
  }
  return action;
};

describe("65 cab dash: bot legality", () => {
  it.each(
    BOT_LEVELS,
  )("level %s only sends swipes the rules accept, as seat 1 and seat 2", (level) => {
    for (const seat of ["p1", "p2"] as const) {
      const bot = createCabBot();
      const rng = makeRng(level);
      let state = fresh(level);
      let sent = 0;
      while (state.winner === null) {
        const action = bot.pick(core.view(state, seat), rng, level);
        if (action !== null) {
          expect(core.isLegal(state, seat, action)).toBe(true);
          expect(action.seat).toBe(seat);
          state = core.apply(state, seat, action, { rng });
          sent += 1;
        }
        state = wait(state, 1);
      }
      expect(sent).toBeGreaterThan(5);
    }
  });

  it.each(
    BOT_LEVELS,
  )("level %s plays a bot match through the runner without a refused swipe", (level) => {
    const runner = createMatchRunner({ core, seed: level, mode: "bot", level, makeRng });
    runner.begin();
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 100_000) {
      steps += 1;
      runner.tick();
    }
    expect(runner.state().match.phase).toBe("match-end");
    expect(runner.log().every((entry) => entry.bot && entry.seat === "p2")).toBe(true);
  });

  it("never swipes while stumbling or airborne", () => {
    const rows = [{ dist: 40, lanes: [1] }];
    expect(drive(rows, 3, { stumble: 10 })).toBeNull();
    expect(drive(rows, 3, { air: 10 })).toBeNull();
  });
});

describe("65 cab dash: bot reaction", () => {
  it.each(BOT_LEVELS)("level %s waits its reaction delay after it first sees a row", (level) => {
    const delay = PROFILES[level].delay;
    expect(delay).toBeGreaterThanOrEqual(8);
    const rows = [{ dist: 40, lanes: [1, 2] }];
    const bot = createCabBot();
    const rng = makeRng(2);
    let first = -1;
    for (let tick = 5; tick < 200 && first < 0; tick += 1) {
      if (bot.pick(viewAt(tick, rows), rng, level) !== null) first = tick;
    }
    // jumps and swipes both wait for the reaction; a clip or a wrong way never acts early
    expect(first === -1 || first >= 5 + delay).toBe(true);
  });

  it("reacts slower at level 1 than level 3 and clips more cars", () => {
    expect(PROFILES[1].delay).toBeGreaterThan(PROFILES[2].delay);
    expect(PROFILES[2].delay).toBeGreaterThan(PROFILES[3].delay);
    expect(PROFILES[1].clip).toBeGreaterThan(PROFILES[2].clip);
    expect(PROFILES[2].clip).toBeGreaterThan(PROFILES[3].clip);
  });

  it("does nothing once the race is decided or when the road is clear", () => {
    const rng = makeRng(1);
    expect(createCabBot().pick({ ...viewAt(50, []), winner: "p1" }, rng, 3)).toBeNull();
    expect(createCabBot().pick(viewAt(50, []), rng, 3)).toBeNull();
    expect(drive([{ dist: 40, lanes: [0] }], 3)).toBeNull();
  });

  it("starts a new memory after reset", () => {
    const bot = createCabBot();
    const rng = makeRng(2);
    const rows = [{ dist: 40, lanes: [1, 2] }];
    for (let tick = 0; tick < 50; tick += 1) bot.pick(viewAt(tick, rows), rng, 3);
    bot.reset?.();
    expect(bot.pick(viewAt(51, rows), rng, 3)).toBeNull();
  });
});

describe("65 cab dash: bot tactics", () => {
  it("swipes to the nearest free lane", () => {
    expect(drive([{ dist: 40, lanes: [1, 2] }], 3)).toEqual({
      type: "swipe",
      seat: "p1",
      dir: "left",
    });
    expect(drive([{ dist: 40, lanes: [0, 1] }], 3)).toEqual({
      type: "swipe",
      seat: "p1",
      dir: "right",
    });
    expect(drive([{ dist: 40, lanes: [1] }], 1, {}, 4)).toMatchObject({ type: "swipe" });
  });

  it("goes two lanes with two swipes, the second queued", () => {
    const rows = [{ dist: 40, lanes: [0, 1] }];
    const sendTwo = (seed: number) => {
      const bot = createCabBot();
      const rng = makeRng(seed);
      const sent: CabAction[] = [];
      for (let tick = 0; tick < 60; tick += 1) {
        const own = sent.length === 1 ? { lane: 1, lanePos: 1.2, queued: null } : {};
        const action = bot.pick(viewAt(tick, rows, { lane: 0, lanePos: 0, ...own }), rng, 1);
        if (action) sent.push(action);
      }
      return sent;
    };
    const sent = [1, 2, 3, 4, 5, 6].map(sendTwo).find((list) => list.length > 0);
    expect(sent?.map((a) => a.dir)).toEqual(["right", "right"]);
  });

  it("holds the second swipe while the queue slot is taken", () => {
    const rows = [{ dist: 40, lanes: [0, 1] }];
    const bot = createCabBot();
    const rng = makeRng(1);
    let sent = 0;
    for (let tick = 0; tick < 60; tick += 1) {
      const view = viewAt(tick, rows, { lane: 1, lanePos: 0.5, queued: 1 });
      if (bot.pick(view, rng, 3)) sent += 1;
    }
    expect(sent).toBe(0);
  });

  it("level 1 never jumps, even when the free lane is two lanes away", () => {
    const own = { lane: 0, lanePos: 0, speed: 33 };
    for (let seed = 1; seed <= 40; seed += 1) {
      const action = drive([{ dist: jumpReach(33) - 0.5, lanes: [0, 1] }], 1, own, seed, 150);
      expect(action?.dir).not.toBe("up");
    }
  });

  it("level 2 and 3 jump a lone car when the free lanes are far, at the right distance", () => {
    const rowsFor = (dist: number) => [{ dist, lanes: [0, 1] }];
    const own = { lane: 0, lanePos: 0, speed: 33 };
    // two lanes away from the only free lane: a jump is the cheaper answer for the lookahead bot
    const far = drive(rowsFor(60), 3, own, 1, 150);
    expect(far).toBeNull();
    const reach = jumpReach(33);
    const inReach = drive(rowsFor(reach - 0.5), 3, own, 1, 150);
    expect(inReach?.dir).toBe("up");
    const level2 = drive(rowsFor(reach - 0.5), 2, own, 1, 150);
    expect(level2?.dir).toBe("up");
  });

  it("gives up on a jump that was left too late", () => {
    const bot = createCabBot();
    const rng = makeRng(1);
    const own = { lane: 0, lanePos: 0, speed: 33 };
    let acted = false;
    for (let tick = 0; tick < 120; tick += 1) {
      const dist = tick < 40 ? 60 : 0.3;
      if (bot.pick(viewAt(tick, [{ dist, lanes: [0, 1] }], own), rng, 3)) acted = true;
    }
    expect(acted).toBe(false);
  });

  it("will not jump into the cars of the next row, and will not jump slow or tired", () => {
    const row = { dist: 5, lanes: [0, 1] };
    const tight = { dist: 20, lanes: [0] };
    const free = { dist: 80, lanes: [2] };
    const view = viewAt(0, [row, tight]);
    expect(canJump(view, row, tight, 0)).toBe(false);
    expect(canJump(view, row, free, 0)).toBe(true);
    expect(canJump(view, row, undefined, 0)).toBe(true);
    expect(canJump({ ...view, own: { ...view.own, speed: 15 } }, row, undefined, 0)).toBe(false);
    expect(canJump({ ...view, own: { ...view.own, rest: 5 } }, row, undefined, 0)).toBe(false);
    expect(jumpReach(33)).toBeGreaterThan(3);
  });

  it("looks at the next row at level 3 to keep its free lane in reach", () => {
    // lane 1 blocked here; lanes 0 and 2 are equally near. The next row blocks lane 2.
    const rows = [
      { dist: 40, lanes: [1] },
      { dist: 80, lanes: [2] },
    ];
    expect(drive(rows, 3)?.dir).toBe("left");
    const other = [rows[0] as RowView, { dist: 80, lanes: [0] }];
    expect(drive(other, 3)?.dir).toBe("right");
  });

  it("sometimes swipes the wrong way at level 1 but never off the road", () => {
    let wrong = 0;
    let total = 0;
    const edge = [{ dist: 40, lanes: [2] }];
    for (let seed = 1; seed <= 400; seed += 1) {
      const action = drive([{ dist: 40, lanes: [1, 2] }], 1, {}, seed);
      if (action?.type !== "swipe") continue;
      total += 1;
      if (action.dir === "right") wrong += 1;
      const atEdge = drive(edge, 1, { lane: 2, lanePos: 2 }, seed);
      if (atEdge) expect(atEdge.dir).toBe("left");
    }
    expect(wrong).toBeGreaterThan(0);
    expect(wrong).toBeLessThan(total * 0.12);
  });

  it("level 1 ignores about one block in eight and clips it", () => {
    let ignored = 0;
    for (let seed = 1; seed <= 300; seed += 1) {
      if (drive([{ dist: 40, lanes: [1] }], 1, {}, seed) === null) ignored += 1;
    }
    expect(ignored).toBeGreaterThan(10);
    expect(ignored).toBeLessThan(80);
  });

  it("predicts the lane after a queued swipe and stays on the road", () => {
    expect(predictedLane(viewAt(0, [], { lane: 1, queued: 1 }))).toBe(2);
    expect(predictedLane(viewAt(0, [], { lane: 2, queued: 1 }))).toBe(2);
    expect(predictedLane(viewAt(0, [], { lane: 0, queued: -1 }))).toBe(0);
    expect(swipesTo(0, 2)).toEqual(["right", "right"]);
    expect(swipesTo(2, 1)).toEqual(["left"]);
    expect(swipesTo(1, 1)).toEqual([]);
  });
});

describe("65 cab dash: bot driving", () => {
  const race = (level: 1 | 2 | 3, seed: number) => {
    const bot = createCabBot();
    const rng = makeRng(seed);
    let state = fresh(seed);
    while (state.winner === null) {
      const action = bot.pick(core.view(state, "p1"), rng, level);
      if (action !== null) state = core.apply(state, "p1", action, { rng });
      state = wait(state, 1);
    }
    return state;
  };

  it("finishes a race at every level, with fewer crashes at the higher levels", () => {
    const crashes = (level: 1 | 2 | 3) => {
      let total = 0;
      for (let seed = 1; seed <= 12; seed += 1) {
        const state = race(level, seed);
        expect(state.cabs.p1.z).toBeGreaterThanOrEqual(1200);
        total += state.cabs.p1.crashes;
      }
      return total;
    };
    const [easy, medium, hard] = [crashes(1), crashes(2), crashes(3)];
    expect(easy).toBeGreaterThan(medium);
    expect(medium).toBeGreaterThanOrEqual(hard);
    expect(hard).toBeLessThan(6);
  });

  it("sends the same swipes for the same seed", () => {
    const run = (level: 1 | 2 | 3) => {
      const bot = createCabBot();
      const rng = makeRng(31);
      let state = swipe(fresh(9), "p2", "up");
      const log: unknown[] = [];
      for (let i = 0; i < 1200 && state.winner === null; i += 1) {
        const action = bot.pick(core.view(state, "p1"), rng, level);
        if (action !== null) {
          log.push([i, action]);
          state = core.apply(state, "p1", action, { rng });
        }
        state = wait(state, 1);
      }
      return log;
    };
    for (const level of BOT_LEVELS) expect(run(level)).toEqual(run(level));
  });

  it("keeps its race alive after a crash (the swipe plan is dropped, not stuck)", () => {
    const crashed = withCab(
      withRows(fresh(), [
        { z: 40, lanes: [1] },
        { z: 100, lanes: [1] },
      ]),
      "p1",
      {
        speed: 30,
      },
    );
    const bot = createCabBot();
    const rng = makeRng(3);
    let state = crashed;
    for (let i = 0; i < 400; i += 1) {
      const action = bot.pick(core.view(state, "p1"), rng, 1);
      if (action !== null) state = core.apply(state, "p1", action, { rng });
      state = wait(state, 1);
    }
    expect(state.cabs.p1.z).toBeGreaterThan(150);
  });
});
