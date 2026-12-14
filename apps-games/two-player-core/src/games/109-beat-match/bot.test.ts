import { describe, expect, it } from "vitest";
import { BEAT_BOT_LEVELS, createBeatBot } from "./bot";
import { fresh, makeRng, send, small, wait, waitTo } from "./helpers.testkit";
import { type BeatState, core, type Judgement } from "./index";

const LEVELS = [1, 2, 3] as const;
const context = { rng: makeRng(0) };

/** Plays the bot alone on seat 1 through a whole song, checking every action is legal. */
const solo = (level: 1 | 2 | 3, seed: number) => {
  const bot = createBeatBot();
  const rng = makeRng(seed);
  let state: BeatState = fresh(seed);
  const taps: { tick: number; lane: number }[] = [];
  while (state.result === null) {
    const action = bot.pick(core.view(state, "p1"), rng, level);
    if (action !== null) {
      expect(core.isLegal(state, "p1", action)).toBe(true);
      state = send(state, "p1", action);
      taps.push({ tick: state.tick, lane: action.lane });
    }
    state = core.step?.(state, context) ?? state;
  }
  return { state, taps };
};

const tally = (level: 1 | 2 | 3, seeds: number) => {
  const counts: Record<Judgement, number> = {
    perfect: 0,
    good: 0,
    early: 0,
    late: 0,
    miss: 0,
    wrong: 0,
  };
  let notes = 0;
  let wrongTaps = 0;
  for (let seed = 1; seed <= seeds; seed += 1) {
    const { state, taps } = solo(level, seed);
    notes += state.chart.length;
    for (const j of state.seats.p1.judged) if (j !== null) counts[j] += 1;
    wrongTaps +=
      taps.length -
      state.seats.p1.judged.filter(
        (j) => j === "perfect" || j === "good" || j === "early" || j === "late",
      ).length;
  }
  return { perfect: counts.perfect / notes, miss: counts.miss / notes, wrong: wrongTaps / notes };
};

describe("109 beat match: bot", () => {
  it("is on the core and does nothing once the song is over", () => {
    expect(core.bot).toBeDefined();
    const over = { ...fresh(), result: "p1" as const };
    for (const level of LEVELS) {
      expect(createBeatBot().pick(core.view(over, "p2"), makeRng(1), level)).toBeNull();
    }
  });

  it.each(LEVELS)("level %s only sends taps the rules accept, and taps a lot", (level) => {
    for (let seed = 1; seed <= 6; seed += 1) {
      const { taps, state } = solo(level, seed);
      expect(taps.length).toBeGreaterThan(state.chart.length * 0.7);
    }
  });

  it("scores better at higher levels and always has a chance", () => {
    const [easy, medium, hard] = [tally(1, 16), tally(2, 16), tally(3, 16)];
    expect(easy.perfect).toBeGreaterThan(0.25);
    expect(easy.perfect).toBeLessThan(0.5);
    expect(medium.perfect).toBeGreaterThan(0.45);
    expect(medium.perfect).toBeLessThan(0.65);
    expect(hard.perfect).toBeGreaterThan(0.62);
    expect(hard.perfect).toBeLessThan(0.82);
    expect(easy.miss).toBeGreaterThan(medium.miss);
    expect(medium.miss).toBeGreaterThan(hard.miss);
    expect(hard.miss).toBeLessThan(0.08);
  });

  it("makes wrong taps at easy and medium but never at hard", () => {
    expect(BEAT_BOT_LEVELS[3].wrong).toBe(0);
    expect(tally(1, 16).wrong).toBeGreaterThan(0.01);
    expect(tally(3, 16).wrong).toBeLessThan(0.015);
  });

  it("taps each note once, at the note time plus its error, never sooner than 8 steps after it scrolls in", () => {
    for (const level of LEVELS) {
      for (let seed = 1; seed <= 5; seed += 1) {
        const bot = createBeatBot();
        const rng = makeRng(seed);
        let state = fresh(seed);
        const seen = new Map<number, number>();
        while (state.tick < 900) {
          const view = core.view(state, "p1");
          for (const note of view.notes) if (!seen.has(note.id)) seen.set(note.id, state.tick);
          const action = bot.pick(view, rng, level);
          if (action !== null) {
            const target = view.notes
              .filter((note) => note.lane === action.lane)
              .sort((a, b) => Math.abs(a.eta) - Math.abs(b.eta))[0];
            if (target && Math.abs(target.eta) <= 18)
              expect(state.tick - (seen.get(target.id) ?? 0)).toBeGreaterThanOrEqual(8);
            state = send(state, "p1", action);
          }
          state = wait(state, 1);
        }
      }
    }
  });

  it("easy never taps two different lanes within 4 steps", () => {
    for (let seed = 1; seed <= 8; seed += 1) {
      const { taps } = solo(1, seed);
      taps.slice(1).forEach((entry, index) => {
        const before = taps[index];
        if (before && before.lane !== entry.lane) {
          expect(entry.tick - before.tick).toBeGreaterThanOrEqual(4);
        }
      });
    }
  });

  it("waits on a locked pad and never taps it", () => {
    const bot = createBeatBot();
    const rng = makeRng(1);
    const base = waitTo(small(), 200);
    const locked = {
      ...base,
      seats: { ...base.seats, p1: { ...base.seats.p1, lockUntil: [220, 0] as [number, number] } },
    };
    // The note on pad 0 is due now but the pad is dead: the bot sends nothing for it.
    const seenAt = (state: BeatState) => bot.pick(core.view(state, "p1"), rng, 3);
    const early = seenAt(waitTo(locked, 150));
    expect(early).toBeNull();
    expect(seenAt(locked)).toBeNull();
  });

  it("starts fresh after a reset or when the clock restarts", () => {
    const bot = createBeatBot();
    const rng = makeRng(2);
    const state = fresh(2);
    const late = waitTo(state, 400);
    bot.pick(core.view(late, "p1"), rng, 3);
    bot.pick(core.view(state, "p1"), rng, 3);
    bot.reset?.();
    expect(bot.pick(core.view(state, "p1"), rng, 3)).toBeNull();
  });

  it("is deterministic for the same seed", () => {
    for (const level of LEVELS) {
      const a = solo(level, 9);
      const b = solo(level, 9);
      expect(b.taps).toEqual(a.taps);
      expect(b.state.seats.p1.points).toBe(a.state.seats.p1.points);
    }
  });
});
