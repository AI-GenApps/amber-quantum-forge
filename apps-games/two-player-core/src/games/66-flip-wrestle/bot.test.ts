import { describe, expect, it } from "vitest";
import type { BotLevel } from "../../bot/types";
import { BOT_LEVELS } from "../../bot/types";
import type { Seat } from "../../match/seats";
import { CLASH_TICKS, HOP_TICKS, RECOVER_TICKS } from "./constants";
import { calm, fresh, hop, makeRng, wait, withWrestler } from "./helpers.testkit";
import { core, createFlipBot, FLIP_BOT_LEVELS } from "./index";
import { gapAfter, hopValue, RIVAL_REACT, rivalLanding } from "./model";
import type { FlipState, FlipView } from "./types";

const LEVELS: readonly BotLevel[] = BOT_LEVELS;

/** A view with the seat-1 side of `state`; handy for the planning model. */
const seen = (state: FlipState, seat: Seat = "p1"): FlipView => core.view(state, seat);

/** Seat 1 at x = 60 facing seat 2 at x = 80 (a gap of 20): a hop reaches contact. */
const close = (): FlipState => withWrestler(calm(), "p1", { x: 60 });

describe("66 flip wrestle: bot levels", () => {
  it("reads the rival later and mistimes more at the easier levels", () => {
    expect(FLIP_BOT_LEVELS[1].delay).toBe(18);
    expect(FLIP_BOT_LEVELS[2].delay).toBe(11);
    expect(FLIP_BOT_LEVELS[3].delay).toBe(5);
    expect(FLIP_BOT_LEVELS[1].error).toBeGreaterThan(FLIP_BOT_LEVELS[2].error);
    expect(FLIP_BOT_LEVELS[2].error).toBeGreaterThan(FLIP_BOT_LEVELS[3].error);
    expect(FLIP_BOT_LEVELS[1].timing).toBe(false);
    expect(FLIP_BOT_LEVELS[2].leanLimit).toBe(40);
    expect(core.bot).toBeDefined();
  });
});

describe("66 flip wrestle: bot model", () => {
  it("reads when the rival could land and the gap after the hops", () => {
    expect(rivalLanding(seen(calm()))).toBe(RIVAL_REACT + HOP_TICKS);
    const hopping = hop(calm(), "p2");
    expect(rivalLanding(seen(hopping))).toBe(HOP_TICKS);
    const landed = wait(hopping, HOP_TICKS);
    expect(rivalLanding(seen(landed))).toBe(RECOVER_TICKS + HOP_TICKS);
    expect(gapAfter(seen(calm()))).toBe(24);
    expect(gapAfter(seen(close()))).toBe(12);
    // 40 - 16 - 16 would be 8: the hops stop at the gap of 12
    expect(gapAfter(seen(hopping))).toBe(12);
  });

  it("level 1 hops whenever it is free, at any lean", () => {
    expect(hopValue(seen(calm()), FLIP_BOT_LEVELS[1])).toBe(1);
    const leaning = withWrestler(close(), "p1", { lean: 70 });
    expect(hopValue(seen(leaning), FLIP_BOT_LEVELS[1])).toBe(1);
  });

  it("will not hop on a lean above its limit", () => {
    const leaning = withWrestler(close(), "p1", { lean: 45 });
    expect(hopValue(seen(leaning), FLIP_BOT_LEVELS[2])).toBe(-100);
    expect(hopValue(seen(leaning), FLIP_BOT_LEVELS[3])).toBe(-100);
  });

  it("likes an approach, and a shove it lands first", () => {
    expect(hopValue(seen(calm()), FLIP_BOT_LEVELS[2])).toBe(4);
    // the rival has just landed and is still recovering: a hop now lands first
    const rivalRecovering = withWrestler(close(), "p2", { recover: RECOVER_TICKS });
    expect(hopValue(seen(rivalRecovering), FLIP_BOT_LEVELS[2])).toBe(35);
    const rested = withWrestler(close(), "p2", { lean: 60 });
    expect(hopValue(seen(withWrestler(rested, "p2", { recover: 15 })), FLIP_BOT_LEVELS[2])).toBe(
      135,
    );
    const edge = hopValue(seen(rivalRecovering), FLIP_BOT_LEVELS[3]);
    expect(edge).toBeGreaterThan(35);
  });

  it("avoids a clash, more so at level 3", () => {
    const idle = close();
    // the rival is free and would hop within 10 steps: that is close to a clash
    const hopping = withWrestler(idle, "p2", { hop: HOP_TICKS - 4 });
    const two = hopValue(seen(hopping), FLIP_BOT_LEVELS[2]);
    const three = hopValue(seen(hopping), FLIP_BOT_LEVELS[3]);
    expect(two).toBeLessThanOrEqual(0);
    expect(three).toBeLessThan(two);
    expect(CLASH_TICKS).toBe(9);
  });

  it("waits while the rival is in the air and would land first on it", () => {
    const hopping = withWrestler(close(), "p2", { hop: 8 });
    expect(hopValue(seen(hopping), FLIP_BOT_LEVELS[2])).toBe(-35);
  });

  it("is helped by a wind that pushes the rival back", () => {
    const toward: FlipState = { ...calm(), wind: { level: "strong", dir: 1 } };
    const against: FlipState = { ...calm(), wind: { level: "strong", dir: -1 } };
    expect(hopValue(seen(toward), FLIP_BOT_LEVELS[2])).toBeGreaterThan(
      hopValue(seen(against), FLIP_BOT_LEVELS[2]),
    );
  });
});

describe("66 flip wrestle: bot actions", () => {
  /** The bot plays `seat` for up to `steps`; returns the ticks at which it hopped. */
  const hops = (level: BotLevel, seat: Seat, steps: number, seed = 1) => {
    const bot = createFlipBot();
    const rng = makeRng(seed);
    let state = calm(seed);
    const ticks: number[] = [];
    for (let i = 0; i < steps && state.result === null; i += 1) {
      const action = bot.pick(core.view(state, seat), rng, level);
      if (action !== null) {
        expect(core.isLegal(state, seat, action)).toBe(true);
        ticks.push(state.tick);
        state = hop(state, seat);
      }
      state = wait(state, 1);
    }
    return ticks;
  };

  it.each(
    LEVELS,
  )("level %i hops with legal taps from either seat, none inside the delay", (level) => {
    for (const seat of ["p1", "p2"] as const) {
      const ticks = hops(level, seat, 300);
      expect(ticks.length).toBeGreaterThan(0);
      expect(ticks[0]).toBeGreaterThanOrEqual(FLIP_BOT_LEVELS[level].delay);
      expect(ticks[0]).toBeLessThanOrEqual(
        FLIP_BOT_LEVELS[level].delay + FLIP_BOT_LEVELS[level].error + 2,
      );
    }
  });

  it("level 1 hops again as soon as its recovery is over", () => {
    const ticks = hops(1, "p1", 400);
    const gaps = ticks.slice(1).map((t, i) => t - (ticks[i] ?? 0));
    expect(gaps.length).toBeGreaterThan(0);
    for (const gap of gaps) expect(gap).toBeGreaterThanOrEqual(HOP_TICKS + RECOVER_TICKS);
    expect(gaps.some((gap) => gap <= HOP_TICKS + RECOVER_TICKS + FLIP_BOT_LEVELS[1].error)).toBe(
      true,
    );
  });

  it("does nothing while airborne, recovering, or after the round", () => {
    const bot = createFlipBot();
    const rng = makeRng(2);
    const state = hop(calm(), "p1");
    for (let i = 0; i < 40; i += 1)
      expect(bot.pick({ ...core.view(state, "p1"), tick: i }, rng, 1)).toBeNull();
    const over = { ...calm(), result: "p2" as const };
    for (let i = 0; i < 40; i += 1)
      expect(bot.pick({ ...core.view(over, "p1"), tick: 100 + i }, rng, 3)).toBeNull();
  });

  it("starts again when time runs backwards (a new round)", () => {
    const bot = createFlipBot();
    const rng = makeRng(3);
    const view = (tick: number) => ({ ...core.view(calm(), "p1"), tick });
    for (let i = 0; i < 30; i += 1) bot.pick(view(100 + i), rng, 1);
    // the delay queue is flushed: the bot must read the court again before it hops
    expect(bot.pick(view(5), rng, 1)).toBeNull();
    bot.reset?.();
    expect(bot.pick(view(1), rng, 1)).toBeNull();
  });

  it("holds back from a hop that would put the rival first", () => {
    const bot = createFlipBot();
    const rng = makeRng(4);
    const state = withWrestler(close(), "p2", { hop: 20 });
    let sent = 0;
    for (let i = 0; i < 30; i += 1) {
      if (bot.pick({ ...core.view(state, "p1"), tick: i }, rng, 2) !== null) sent += 1;
    }
    expect(sent).toBe(0);
    expect(fresh().result).toBeNull();
  });
});
