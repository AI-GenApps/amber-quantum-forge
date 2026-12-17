import { describe, expect, it } from "vitest";
import type { BotLevel } from "../../bot/types";
import { createIceBot, ICE_BOT_LEVELS, STICKS } from "./bot";
import {
  act,
  BROKEN,
  fresh,
  indexOf,
  makeRng,
  place,
  placeOn,
  wait,
  withTiles,
} from "./helpers.testkit";
import { core } from "./index";
import type { IceAction, IceState } from "./types";

const LEVELS = [1, 2, 3] as const;

/** Plays a whole round with a bot per seat; every action must be legal. */
const round = (l1: BotLevel, l2: BotLevel, seed: number, start: IceState = fresh(seed)) => {
  const bots = { p1: createIceBot(), p2: createIceBot() };
  const rngs = { p1: makeRng(seed), p2: makeRng(seed + 1) };
  const levels = { p1: l1, p2: l2 };
  let state = start;
  let actions = 0;
  while (core.outcome(state) === null) {
    for (const seat of ["p1", "p2"] as const) {
      const action = bots[seat].pick(core.view(state, seat), rngs[seat], levels[seat]);
      if (action !== null) {
        expect(core.isLegal(state, seat, action)).toBe(true);
        state = act(state, seat, action);
        actions += 1;
      }
    }
    state = wait(state, 1);
  }
  return { state, actions };
};

describe("63 cracking ice: bot", () => {
  it("is on the core with three levels that look further and react faster", () => {
    expect(core.bot).toBeDefined();
    const [easy, medium, hard] = LEVELS.map((level) => ICE_BOT_LEVELS[level]);
    expect(easy?.reaction).toBeGreaterThan(medium?.reaction ?? 0);
    expect(medium?.reaction).toBeGreaterThan(hard?.reaction ?? 0);
    expect(easy?.horizon).toBeLessThan(medium?.horizon ?? 0);
    expect(medium?.horizon).toBeLessThan(hard?.horizon ?? 0);
    expect(easy?.shoveBonus).toBe(0);
    expect(STICKS).toHaveLength(12);
    for (const stick of STICKS) expect(Math.hypot(stick.x, stick.y)).toBeCloseTo(1, 9);
  });

  it.each(LEVELS)("level %s plays whole rounds with legal sticks only", (level) => {
    for (let seed = 1; seed <= 6; seed += 1) {
      const { state, actions } = round(level, level, seed);
      expect(actions).toBeGreaterThan(0);
      expect(core.outcome(state)).not.toBeNull();
    }
  });

  it("is deterministic for the same seed", () => {
    for (const level of LEVELS) {
      expect(JSON.stringify(round(level, 2, 4).state)).toBe(
        JSON.stringify(round(level, 2, 4).state),
      );
    }
  });

  it("does nothing when the round is over or its own character has fallen", () => {
    const bot = createIceBot();
    const over = core.view({ ...fresh(), winner: "p2" }, "p1");
    expect(bot.pick(over, makeRng(1), 3)).toBeNull();
    const state = fresh();
    const fallen = {
      ...state,
      skaters: { ...state.skaters, p1: { ...state.skaters.p1, fallen: true } },
    };
    expect(bot.pick(core.view(fallen, "p1"), makeRng(1), 3)).toBeNull();
  });

  it("looks right away at the start and then only once per reaction time", () => {
    for (const level of LEVELS) {
      const bot = createIceBot();
      const rng = makeRng(1);
      let state = fresh();
      const looks: number[] = [];
      for (let i = 0; i < 80; i += 1) {
        const action = bot.pick(core.view(state, "p1"), rng, level);
        if (action) {
          looks.push(state.tick);
          state = act(state, "p1", action);
        }
        state = wait(state, 1);
      }
      expect(looks[0]).toBe(0);
      expect(looks[1]).toBe(Math.min(ICE_BOT_LEVELS[level].reaction, 10));
      expect((looks[2] ?? 0) - (looks[1] ?? 0)).toBe(ICE_BOT_LEVELS[level].reaction);
    }
  });

  it("keeps away from broken ground it can see at medium and hard", () => {
    const wall = Object.fromEntries(Array.from({ length: 24 }, (_, i) => [i, BROKEN]));
    const trap = withTiles(placeOn(placeOn(fresh(), "p1", 2, 5), "p2", 4, 7), wall);
    for (const level of [2, 3] as const) {
      for (let seed = 1; seed <= 5; seed += 1) {
        const action = createIceBot().pick(core.view(trap, "p1"), makeRng(seed), level);
        expect(action).toMatchObject({ type: "steer" });
        // y > 0 is up the floor, toward the broken rows
        expect((action as Extract<IceAction, { type: "steer" }>).y).toBeLessThan(0.55);
      }
    }
  });

  it("shoves a rival toward a hole at medium and hard, never at easy", () => {
    // the rival is on the move (so it is not doomed by its own tile) with a hole beside it
    const setup = (seat: "p1" | "p2", hole: number) => {
      const rivalSeat = seat === "p1" ? "p2" : "p1";
      const base = place(place(fresh(), seat, 44, 100), rivalSeat, 52, 100);
      const moving = {
        ...base,
        skaters: { ...base.skaters, [rivalSeat]: { ...base.skaters[rivalSeat], vy: -55 } },
      };
      return withTiles(moving, { [hole]: BROKEN });
    };
    const pick = (state: IceState, seat: "p1" | "p2", level: BotLevel) =>
      createIceBot().pick(core.view(state, seat), makeRng(1), level) as Extract<
        IceAction,
        { type: "steer" }
      >;
    const bottom = setup("p1", indexOf(4, 6));
    expect(pick(bottom, "p1", 3).x).toBeGreaterThan(0.8);
    expect(pick(bottom, "p1", 2).x).toBeGreaterThan(0.8);
    // seat 2 sees the floor turned half a turn: its rival stands to its own left, the hole beyond
    const top = place(place(fresh(), "p2", 52, 44), "p1", 44, 44);
    const topMoving = {
      ...top,
      skaters: { ...top.skaters, p1: { ...top.skaters.p1, vy: 55 } },
    };
    const turned = withTiles(topMoving, { [indexOf(1, 2)]: BROKEN });
    expect(pick(turned, "p2", 3).x).toBeGreaterThan(0.8);
    // at easy the same spot is just another position to walk away from
    expect(pick(bottom, "p1", 1).type).toBe("steer");
  });

  it("starts fresh after reset", () => {
    const bot = createIceBot();
    const view = core.view(fresh(), "p1");
    expect(bot.pick(view, makeRng(1), 2)).not.toBeNull();
    expect(bot.pick(view, makeRng(1), 2)).toBeNull();
    bot.reset?.();
    expect(bot.pick(view, makeRng(1), 2)).not.toBeNull();
  });
});
