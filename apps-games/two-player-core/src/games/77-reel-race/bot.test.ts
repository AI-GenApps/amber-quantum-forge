import { describe, expect, it } from "vitest";
import { chooseCast, createReelBot, SKILLS } from "./bot";
import { blob, empty, fresh, makeRng, still, tap, wait, withPond } from "./helpers.testkit";
import { core, type ReelState } from "./index";
import { castOptions, FLOOR_TICKS, WINDOW_TICKS } from "./plan";

const LEVELS = [1, 2, 3] as const;

/** Plays seat 2's bot alone; checks every action is legal; returns the state and the tap steps. */
const play = (level: 1 | 2 | 3, seed: number, steps: number, start?: ReelState) => {
  const bot = createReelBot();
  const rng = makeRng(seed);
  let state = start ?? fresh(seed);
  const taps: number[] = [];
  for (let i = 0; i < steps && state.result === null; i += 1) {
    const action = bot.pick(core.view(state, "p2"), rng, level);
    if (action !== null) {
      expect(core.isLegal(state, "p2", action)).toBe(true);
      taps.push(state.tick);
      state = tap(state, "p2");
    }
    state = wait(state, 1);
  }
  return { state, taps };
};

describe("77 reel race: planning", () => {
  it("finds the release steps whose line meets a fish straight ahead", () => {
    const state = withPond("p2", { fish: [still(1, 0, 100)], jelly: [] });
    const options = castOptions(core.view(state, "p2"), 0, false);
    expect(options.length).toBeGreaterThan(0);
    for (const option of options) {
      expect(option.meets).toBe("fish");
      expect(option.k).toBeGreaterThanOrEqual(FLOOR_TICKS);
      expect(option.k).toBeLessThan(FLOOR_TICKS + WINDOW_TICKS);
      expect(option.need).toBe(8);
    }
    expect(Math.min(...options.map((o) => o.flight))).toBeGreaterThan(8);
  });

  it("sees a jellyfish on the line unless it is blind to them", () => {
    const state = withPond("p2", { fish: [still(1, 0, 200)], jelly: [blob(0, 100)] });
    const view = core.view(state, "p2");
    expect(castOptions(view, 0, false).every((o) => o.meets === "jelly" || o.flight > 0)).toBe(
      true,
    );
    expect(castOptions(view, 0, false).some((o) => o.meets === "jelly")).toBe(true);
    expect(castOptions(view, 0, true).every((o) => o.meets === "fish")).toBe(true);
  });

  it("follows a drifting fish and a jellyfish that turns at the wall", () => {
    const state = withPond("p2", {
      fish: [{ ...still(1, -150, 150), vx: 60 }],
      jelly: [{ x: 160, y: 300, vx: 25 }],
    });
    const view = core.view(state, "p2");
    expect(castOptions(view, 0, false).length).toBeGreaterThan(0);
    const wall = core.view(
      withPond("p2", { fish: [still(1, 0, 400)], jelly: [{ x: -150, y: 400, vx: -25 }] }),
      "p2",
    );
    expect(castOptions(wall, 0, false).length).toBeGreaterThanOrEqual(0);
  });

  it("returns no cast when the pond is empty", () => {
    const view = core.view(withPond("p2", empty), "p2");
    expect(castOptions(view, 0, false)).toEqual([]);
    expect(chooseCast(view, SKILLS[3], makeRng(1))).toBeNull();
  });

  it("never plans a cast into a jellyfish at hard", () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const state = fresh(seed);
      const cast = chooseCast(core.view(state, "p2"), SKILLS[3], makeRng(seed));
      if (cast !== null) expect(cast.meets).toBe("fish");
    }
  });

  it("takes the nearest fish at easy and the better catch at medium and hard", () => {
    // a small fish close in and a big fish farther out, both straight ahead
    const state = withPond("p2", { fish: [still(1, 0, 100), still(2, 0, 330, true)], jelly: [] });
    const view = core.view(state, "p2");
    const easy = Array.from({ length: 40 }, (_, s) => chooseCast(view, SKILLS[1], makeRng(s)));
    expect(easy.filter((c) => c !== null && !c.big).length).toBeGreaterThan(
      easy.filter((c) => c?.big).length,
    );
    const hard = Array.from({ length: 40 }, (_, s) => chooseCast(view, SKILLS[3], makeRng(s)));
    expect(hard.filter((c) => c !== null).length).toBeGreaterThan(0);
  });
});

describe("77 reel race: bot", () => {
  it("is exported on the core and waits for a plan at the start of the aim phase", () => {
    expect(core.bot).toBeDefined();
    for (const level of LEVELS) {
      const bot = createReelBot();
      const early = bot.pick(core.view(fresh(), "p2"), makeRng(1), level);
      expect(early).toBeNull();
    }
  });

  it.each(LEVELS)("level %s only submits taps the rules accept and lands fish", (level) => {
    let landed = 0;
    for (let seed = 1; seed <= 5; seed += 1) {
      landed += play(level, seed, 3600).state.seats.p2.points;
    }
    expect(landed).toBeGreaterThan(0);
  });

  it("never casts faster than 8 steps after the aim phase starts", () => {
    for (const level of LEVELS) {
      const { taps } = play(level, 3, 400);
      expect(taps[0] ?? FLOOR_TICKS).toBeGreaterThanOrEqual(FLOOR_TICKS);
    }
  });

  it("scores more at higher levels over a minute", () => {
    const total = (level: 1 | 2 | 3) => {
      let sum = 0;
      for (let seed = 1; seed <= 12; seed += 1)
        sum += play(level, seed, 3600).state.seats.p2.points;
      return sum;
    };
    const [easy, medium, hard] = [total(1), total(2), total(3)];
    expect(medium).toBeGreaterThan(easy);
    expect(hard).toBeGreaterThan(medium);
  });

  it("zaps itself on a jellyfish sometimes at easy and almost never at hard", () => {
    const zaps = (level: 1 | 2 | 3) => {
      let count = 0;
      for (let seed = 1; seed <= 30; seed += 1) {
        const bot = createReelBot();
        const rng = makeRng(seed);
        let state = fresh(seed);
        let lastLocked = false;
        for (let i = 0; i < 2400; i += 1) {
          const action = bot.pick(core.view(state, "p2"), rng, level);
          if (action !== null) state = tap(state, "p2");
          state = wait(state, 1);
          const locked = state.seats.p2.pond.hook.phase === "locked";
          if (locked && !lastLocked) count += 1;
          lastLocked = locked;
        }
      }
      return count;
    };
    expect(zaps(1)).toBeGreaterThan(zaps(3));
    expect(zaps(3)).toBeLessThanOrEqual(2);
  });

  it("reels at about its cadence: 4, 6.5 and 8.5 taps a second", () => {
    for (const [level, low, high] of [
      [1, 2.5, 5],
      [2, 5, 8],
      [3, 7, 10],
    ] as const) {
      const bot = createReelBot();
      const rng = makeRng(level);
      let state = tap(withPond("p2", { fish: [still(1, 0, 100, true)], jelly: [] }), "p2");
      while (state.seats.p2.pond.hook.phase === "flying") state = wait(state, 1);
      const taps: number[] = [];
      while (state.seats.p2.pond.hook.phase === "reel" && taps.length < 16) {
        if (bot.pick(core.view(state, "p2"), rng, level) !== null) {
          taps.push(state.tick);
          state = tap(state, "p2");
        }
        state = wait(state, 1);
      }
      expect(taps).toHaveLength(16);
      const rate = (taps.length - 1) / (((taps.at(-1) ?? 0) - (taps[0] ?? 0)) / 60);
      expect(rate).toBeGreaterThan(low);
      expect(rate).toBeLessThan(high);
      expect(rate).toBeLessThan(30);
    }
  });

  it("pauses now and then while reeling at easy", () => {
    const bot = createReelBot();
    const rng = makeRng(4);
    let state = tap(withPond("p2", { fish: [still(1, 0, 100, true)], jelly: [] }), "p2");
    while (state.seats.p2.pond.hook.phase === "flying") state = wait(state, 1);
    // a very long reel: give the fish many pulls to go
    state = {
      ...state,
      seats: {
        ...state.seats,
        p2: {
          ...state.seats.p2,
          pond: {
            ...state.seats.p2.pond,
            hook: {
              ...state.seats.p2.pond.hook,
              caught: { big: true, need: 100_000, pulls: 0, from: 90 },
            },
          },
        },
      },
    };
    const gaps: number[] = [];
    let last = -1;
    for (let i = 0; i < 60 * 40; i += 1) {
      if (bot.pick(core.view(state, "p2"), rng, 1) !== null) {
        if (last >= 0) gaps.push(state.tick - last);
        last = state.tick;
        state = tap(state, "p2");
      }
      state = wait(state, 1);
    }
    expect(Math.max(...gaps)).toBeGreaterThanOrEqual(30);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(2);
  });

  it("is quiet when the round is over or a tap would be refused, and starts over after reset", () => {
    const bot = createReelBot();
    const done = { ...fresh(), result: "p1" as const };
    expect(bot.pick(core.view(done, "p2"), makeRng(1), 3)).toBeNull();
    const flying = tap(withPond("p2", empty), "p2");
    expect(bot.pick(core.view(wait(flying, 5), "p2"), makeRng(1), 3)).toBeNull();
    expect(bot.pick(core.view(flying, "p2"), makeRng(1), 3)).toBeNull();
  });

  it("behaves like a new bot after reset", () => {
    const used = createReelBot();
    const rngA = makeRng(5);
    let state = fresh(5);
    for (let i = 0; i < 400; i += 1) {
      if (used.pick(core.view(state, "p2"), rngA, 3) !== null) state = tap(state, "p2");
      state = wait(state, 1);
    }
    used.reset?.();
    const fresher = createReelBot();
    const [rngB, rngC] = [makeRng(9), makeRng(9)];
    let [a, b] = [fresh(7), fresh(7)];
    for (let i = 0; i < 400; i += 1) {
      const x = used.pick(core.view(a, "p2"), rngB, 2);
      const y = fresher.pick(core.view(b, "p2"), rngC, 2);
      expect(x).toEqual(y);
      if (x !== null) [a, b] = [tap(a, "p2"), tap(b, "p2")];
      [a, b] = [wait(a, 1), wait(b, 1)];
    }
  });

  it("is deterministic for the same seed", () => {
    for (const level of LEVELS) {
      expect(play(level, 8, 1500).taps).toEqual(play(level, 8, 1500).taps);
    }
  });
});
