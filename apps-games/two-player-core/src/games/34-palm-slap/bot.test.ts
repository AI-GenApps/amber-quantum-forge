import { describe, expect, it } from "vitest";
import { BIN_STEPS, BINS, BLUFF, createPalmBot, EASY_FREEZE } from "./bot";
import { exchange, fresh, goLive, makeRng, tap, wait } from "./helpers.testkit";
import { core, LIVE_STEPS, type PalmState, READY_STEPS } from "./index";

const LEVELS = [1, 2, 3] as const;

/**
 * Plays one exchange with the bot in `seat` against a scripted human; returns the live step the bot
 * tapped on (null when it never did). `human` is the human's tap step or null.
 */
const botTap = (
  level: 1 | 2 | 3,
  seed: number,
  seat: "p1" | "p2",
  human: number | null,
  bot = createPalmBot(),
  start: PalmState = fresh("p1", seed),
): { at: number | null; state: PalmState } => {
  const rng = makeRng(seed);
  const other = seat === "p1" ? "p2" : "p1";
  let state = start;
  let at: number | null = null;
  for (let i = 0; i < 1000 && state.phase !== "result"; i += 1) {
    const action = bot.pick(core.view(state, seat), rng, level);
    if (action !== null) {
      expect(core.isLegal(state, seat, action)).toBe(true);
      at = state.phaseTick;
      state = tap(state, seat);
    }
    if (
      human === state.phaseTick &&
      state.phase === "live" &&
      core.isLegal(state, other, { type: "tap" })
    ) {
      state = tap(state, other);
    }
    state = wait(state, 1);
  }
  return { at, state };
};

interface PlanSpec {
  readonly seat: "p2";
  /** Who attacks in this exchange. */
  readonly first: "p1" | "p2";
  readonly e: number;
  /** The human's observed tap step this exchange (a slap if the bot defends, a dodge if it attacks). */
  readonly seen: number | null;
}

/**
 * Feeds the bot one exchange as a human would present it (ready beat, then the human's tap shows
 * up) and returns the live step on which the bot taps, found by scanning the clock forward.
 */
const planAt = (
  bot: ReturnType<typeof createPalmBot>,
  rng: ReturnType<typeof makeRng>,
  level: 1 | 2 | 3,
  spec: PlanSpec,
): number => {
  const base: PalmState = { ...fresh(spec.first), exchange: spec.e };
  const attacking = spec.first === spec.seat;
  bot.pick(core.view(base, spec.seat), rng, level);
  const live: PalmState = { ...base, phase: "live" };
  const seen = spec.seen === null ? {} : attacking ? { dodgeAt: spec.seen } : { slapAt: spec.seen };
  for (let t = 0; t < LIVE_STEPS; t += 1) {
    const state: PalmState = { ...live, phaseTick: t, ...seen };
    if (bot.pick(core.view(state, spec.seat), rng, level) !== null) return t;
  }
  return Number.POSITIVE_INFINITY;
};

describe("34 palm slap: bot", () => {
  it("is exported on the core, does nothing in the ready beat and at step 0", () => {
    expect(core.bot).toBeDefined();
    for (const level of LEVELS) {
      const bot = createPalmBot();
      for (let i = 0; i < READY_STEPS; i += 1) {
        expect(bot.pick(core.view(wait(fresh(), i), "p2"), makeRng(1), level)).toBeNull();
      }
    }
  });

  it.each(
    LEVELS,
  )("level %s only taps when the rules accept it, as attacker and as defender", (level) => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const slapper = botTap(level, seed, "p1", null);
      expect(slapper.at).not.toBeNull();
      expect(slapper.at).toBeLessThan(LIVE_STEPS);
      const dodger = botTap(level, seed, "p2", 50);
      if (dodger.at !== null) expect(dodger.at).toBeLessThan(LIVE_STEPS);
    }
  });

  it("slaps in the easy span of 0.6 to 2.9 s and dodges in 0.5 to 2.9 s", () => {
    const slaps: number[] = [];
    const dodges: number[] = [];
    for (let seed = 1; seed <= 80; seed += 1) {
      slaps.push(botTap(1, seed, "p1", null).at ?? -1);
      const d = botTap(1, seed, "p2", null).at;
      if (d !== null) dodges.push(d);
    }
    expect(Math.min(...slaps)).toBeGreaterThanOrEqual(36);
    expect(Math.max(...slaps)).toBeLessThanOrEqual(174);
    expect(Math.min(...dodges)).toBeGreaterThanOrEqual(30);
    expect(Math.max(...dodges)).toBeLessThanOrEqual(174);
    expect(Math.max(...slaps) - Math.min(...slaps)).toBeGreaterThan(60);
  });

  it("freezes without dodging in about 40% of easy exchanges", () => {
    let frozen = 0;
    const games = 200;
    for (let seed = 1; seed <= games; seed += 1)
      if (botTap(1, seed, "p2", null).at === null) frozen += 1;
    expect(frozen / games).toBeGreaterThan(EASY_FREEZE - 0.12);
    expect(frozen / games).toBeLessThan(EASY_FREEZE + 0.12);
  });

  it("never freezes at medium or hard", () => {
    for (const level of [2, 3] as const) {
      for (let seed = 1; seed <= 40; seed += 1) {
        expect(botTap(level, seed, "p2", null).at).not.toBeNull();
      }
    }
  });

  it("never taps in the ready beat or the result beat, even late in an exchange", () => {
    for (const level of LEVELS) {
      const bot = createPalmBot();
      const rng = makeRng(2);
      const over = exchange(fresh("p1", 2), { slap: 10 });
      expect(over.phase).toBe("result");
      expect(bot.pick(core.view(over, "p1"), rng, level)).toBeNull();
      expect(bot.pick(core.view(over, "p2"), rng, level)).toBeNull();
    }
  });

  it("learns where a human dodges and slaps where they have not (medium and hard)", () => {
    for (const [level, floor] of [
      [2, 0.7],
      [3, 0.7],
    ] as const) {
      let late = 0;
      let total = 0;
      for (let seed = 1; seed <= 20; seed += 1) {
        const bot = createPalmBot();
        const rng = makeRng(seed);
        for (let e = 1; e <= 12; e += 1) {
          // the human dodges in each of the first five bins in turn and never in the last
          const plan = planAt(bot, rng, level, {
            seat: "p2",
            first: "p2",
            e,
            seen: ((e - 1) % 5) * 30 + 10,
          });
          if (e > 6) {
            total += 1;
            if (plan >= LIVE_STEPS - BIN_STEPS) late += 1;
          }
        }
      }
      expect(late / total).toBeGreaterThan(floor);
    }
  });

  it("learns a human's slap time and dodges around it (medium within 0.15 s of the bin)", () => {
    for (const [level, low, high, floor] of [
      [2, 96, 114, 0.7],
      [3, 96, 108, 0.85],
    ] as const) {
      let near = 0;
      let total = 0;
      for (let seed = 1; seed <= 20; seed += 1) {
        const bot = createPalmBot();
        const rng = makeRng(seed);
        for (let e = 1; e <= 12; e += 1) {
          const plan = planAt(bot, rng, level, { seat: "p2", first: "p1", e, seen: 100 });
          if (e > 6) {
            total += 1;
            if (plan >= low && plan <= high) near += 1;
          }
        }
      }
      expect(near / total).toBeGreaterThan(floor);
    }
  });

  it("forgets old habits: recent slap times count for more", () => {
    const bot = createPalmBot();
    const rng = makeRng(7);
    const plans: number[] = [];
    for (let e = 1; e <= 14; e += 1) {
      const seen = e <= 7 ? 40 : 140;
      plans.push(planAt(bot, rng, 2, { seat: "p2", first: "p1", e, seen }));
    }
    // once the human moves to 140, the medium bot follows within a few exchanges
    expect(plans.slice(11).filter((t) => t >= 105).length).toBeGreaterThanOrEqual(2);
    expect(plans.slice(2, 7).filter((t) => t < 60).length).toBeGreaterThanOrEqual(3);
  });

  it("bluffs with a slap in the last 0.2 s in about one hard exchange in five", () => {
    let bluffs = 0;
    const games = 300;
    for (let seed = 1; seed <= games; seed += 1) {
      const at = botTap(3, seed, "p1", null).at ?? 0;
      if (at >= LIVE_STEPS - 12) bluffs += 1;
    }
    expect(bluffs / games).toBeGreaterThan(BLUFF - 0.1);
    expect(bluffs / games).toBeLessThan(BLUFF + 0.12);
  });

  it("fixes its dodge time before the slap: a slap in flight changes nothing", () => {
    for (const level of LEVELS) {
      for (let seed = 1; seed <= 15; seed += 1) {
        const calm = planAt(createPalmBot(), makeRng(seed), level, {
          seat: "p2",
          first: "p1",
          e: 1,
          seen: null,
        });
        const slapped = planAt(createPalmBot(), makeRng(seed), level, {
          seat: "p2",
          first: "p1",
          e: 1,
          seen: 5,
        });
        expect(slapped).toBe(calm);
      }
    }
  });

  it("does nothing after the game is decided and starts fresh after reset", () => {
    const bot = createPalmBot();
    const won: PalmState = { ...goLive(fresh()), winner: "p1" };
    expect(bot.pick(core.view(won, "p1"), makeRng(1), 3)).toBeNull();
    bot.reset?.();
    expect(bot.pick(core.view(goLive(fresh()), "p1"), makeRng(1), 3)).toBeNull();
  });

  it("is deterministic for the same seed", () => {
    for (const level of LEVELS) {
      expect(botTap(level, 12, "p1", 40).at).toBe(botTap(level, 12, "p1", 40).at);
    }
    expect(BINS).toBe(6);
  });
});
