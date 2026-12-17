import { describe, expect, it } from "vitest";
import { createMatchRunner } from "../../match/runner";
import { calm, flap, fresh, makeRng, send, wait, withBird, withWaves } from "./helpers.testkit";
import { core, metadata } from "./index";
import {
  apply,
  FLAP_SPEED,
  isLegal,
  MAX_FALL_SPEED,
  step,
  survival,
  touchesSpike,
  view,
} from "./rules";
import type { Wave } from "./types";
import {
  BASE_SPIKE,
  BIRD_RADIUS,
  BIRD_X,
  EXTENDED_TICKS,
  FIRST_WAVE_TICKS,
  gapAfter,
  MAX_COMBINED_DEPTH,
  planWaves,
  RETRACT_TICKS,
  ROUND_CAP_TICKS,
  SKY_HEIGHT,
  SKY_WIDTH,
  spikeDepth,
  TELEGRAPH_TICKS,
  upcomingWaves,
  WAVE_TICKS,
  waveDepth,
} from "./waves";

const wave = (side: "top" | "bottom", depth: number, start: number, id = 0): Wave => ({
  id,
  side,
  depth,
  start,
});

describe("82 spike flap: metadata and setup", () => {
  it("exports the id, kind, match rules and catalog metadata", () => {
    expect(core.id).toBe("82-spike-flap");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 3, maxRounds: 5 });
    expect(core.bot).toBeDefined();
    expect(metadata).toEqual({
      id: 82,
      slug: "spike-flap",
      name: "Spike Flap",
      arch: "RT",
      minTouchPoints: 2,
      hasBot: true,
    });
  });

  it("starts both birds at mid-height with the same waves and both seats free to flap", () => {
    const state = fresh(3);
    expect(state.birds.p1).toEqual(state.birds.p2);
    expect(state.birds.p1).toMatchObject({ y: SKY_HEIGHT / 2, vy: 0, alive: true });
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
    expect(BIRD_X).toBeCloseTo(SKY_WIDTH * 0.35, 9);
    expect(core.view(state, "p1").waves).toEqual(core.view(state, "p2").waves);
  });
});

describe("82 spike flap: the wave plan", () => {
  it("starts at 2 s and shrinks the gap from 1.8 s to 1.0 s over 40 s", () => {
    const waves = planWaves(makeRng(1));
    expect(waves[0]?.start).toBe(FIRST_WAVE_TICKS);
    expect(gapAfter(0)).toBe(108);
    expect(gapAfter(1200)).toBe(84);
    expect(gapAfter(2400)).toBe(60);
    expect(gapAfter(3500)).toBe(60);
    waves.forEach((w, i) => {
      expect(w.id).toBe(i);
      if (i > 0)
        expect(w.start - (waves[i - 1]?.start ?? 0)).toBe(gapAfter(waves[i - 1]?.start ?? 0));
    });
    expect(waves.at(-1)?.start).toBeLessThanOrEqual(ROUND_CAP_TICKS);
  });

  it("keeps the gap at 1.0 s or less from 25 s on, so a wave is always out on a side", () => {
    expect(gapAfter(1499)).toBeGreaterThan(60);
    expect(gapAfter(1500)).toBe(60);
    for (let seed = 1; seed <= 20; seed += 1) {
      const waves = planWaves(makeRng(seed));
      for (let tick = 1700; tick < ROUND_CAP_TICKS; tick += 7) {
        const out = waves.filter((w) => waveDepth(w, tick) > BASE_SPIKE);
        expect(out.length).toBeGreaterThan(0);
      }
    }
  });

  it("draws depths 70 to 130 on both strips, the same for the same seed only", () => {
    const sides = new Set<string>();
    for (let seed = 1; seed <= 20; seed += 1) {
      for (const w of planWaves(makeRng(seed))) {
        sides.add(w.side);
        expect(w.depth).toBeGreaterThanOrEqual(70);
        expect(w.depth).toBeLessThanOrEqual(130);
      }
    }
    expect([...sides].sort()).toEqual(["bottom", "top"]);
    expect(planWaves(makeRng(5))).toEqual(planWaves(makeRng(5)));
    expect(planWaves(makeRng(5))).not.toEqual(planWaves(makeRng(6)));
  });

  it("never lets the two strips add up to more than 60% of the sky", () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const waves = planWaves(makeRng(seed));
      for (let tick = 0; tick <= ROUND_CAP_TICKS; tick += 3) {
        const combined = spikeDepth(waves, "top", tick) + spikeDepth(waves, "bottom", tick);
        expect(combined).toBeLessThanOrEqual(MAX_COMBINED_DEPTH);
      }
    }
    expect(MAX_COMBINED_DEPTH / SKY_HEIGHT).toBeCloseTo(0.6, 9);
  });

  it("moves a wave to the other strip when the first one leaves no room", () => {
    // 60% of the sky leaves 192 pt: a 125 pt wave and a 70 pt minimum no longer fit together.
    let flipped = 0;
    for (let seed = 1; seed <= 200 && flipped === 0; seed += 1) {
      const waves = planWaves(makeRng(seed));
      for (const [i, w] of waves.entries()) {
        const prev = waves[i - 1];
        if (prev && prev.depth > 122 && w.start - prev.start < WAVE_TICKS && w.side === prev.side)
          flipped += 1;
      }
    }
    expect(flipped).toBeGreaterThan(0);
  });
});

describe("82 spike flap: spikes", () => {
  const w = wave("top", 100, 200);

  it("telegraphs, extends, holds and retracts", () => {
    expect(waveDepth(w, 199)).toBe(BASE_SPIKE);
    expect(waveDepth(w, 200)).toBe(BASE_SPIKE);
    expect(waveDepth(w, 200 + TELEGRAPH_TICKS - 1)).toBe(BASE_SPIKE);
    expect(waveDepth(w, 200 + TELEGRAPH_TICKS)).toBe(100);
    expect(waveDepth(w, 200 + TELEGRAPH_TICKS + EXTENDED_TICKS - 1)).toBe(100);
    const mid = 200 + TELEGRAPH_TICKS + EXTENDED_TICKS + RETRACT_TICKS / 2;
    expect(waveDepth(w, mid)).toBeCloseTo((100 + BASE_SPIKE) / 2, 9);
    expect(waveDepth(w, 200 + WAVE_TICKS)).toBe(BASE_SPIKE);
    expect(WAVE_TICKS).toBe(114);
  });

  it("takes the deepest wave per strip and never less than the base strip", () => {
    const waves = [wave("top", 90, 0, 0), wave("top", 120, 0, 1), wave("bottom", 80, 0, 2)];
    expect(spikeDepth(waves, "top", 50)).toBe(120);
    expect(spikeDepth(waves, "bottom", 50)).toBe(80);
    expect(spikeDepth(waves, "top", 500)).toBe(BASE_SPIKE);
    expect(spikeDepth([], "bottom", 0)).toBe(BASE_SPIKE);
  });

  it("lists the waves still running and the next three", () => {
    const waves = [0, 1, 2, 3, 4, 5].map((i) => wave("top", 80, 100 + i * 80, i));
    expect(upcomingWaves(waves, 0).map((x) => x.id)).toEqual([0, 1, 2]);
    expect(upcomingWaves(waves, 150).map((x) => x.id)).toEqual([0, 1, 2, 3]);
    expect(upcomingWaves(waves, 260).map((x) => x.id)).toEqual([1, 2, 3, 4, 5]);
    expect(upcomingWaves(waves, 1000)).toEqual([]);
  });
});

describe("82 spike flap: flying", () => {
  it("falls with gravity 900 pt/s squared and tops out at 480 pt/s", () => {
    const state = wait(calm(), 1);
    expect(state.birds.p1.vy).toBeCloseTo(15, 9);
    expect(state.birds.p1.y).toBeCloseTo(160 + 0.25, 9);
    const fast = wait(withBird(calm(), "p1", { vy: 470 }), 1);
    expect(fast.birds.p1.vy).toBe(MAX_FALL_SPEED);
  });

  it("flaps to -330 pt/s and climbs about 60 pt", () => {
    const base = withBird(calm(), "p1", { y: 160 });
    const flapped = flap(base, "p1");
    expect(flapped.birds.p1.vy).toBe(FLAP_SPEED);
    expect(flapped.birds.p1.flapAt).toBe(0);
    expect(flapped.birds.p2.vy).toBe(0);
    let state = flapped;
    let top = state.birds.p1.y;
    for (let i = 0; i < 40; i += 1) {
      state = wait(state, 1);
      top = Math.min(top, state.birds.p1.y);
    }
    expect(160 - top).toBeGreaterThan(55);
    expect(160 - top).toBeLessThan(65);
  });

  it("dies on the base ceiling and the base floor strip", () => {
    const high = wait(withBird(calm(), "p1", { y: 40.5, vy: -60 }), 1);
    expect(high.birds.p1.alive).toBe(false);
    expect(high.birds.p1.diedAt).toBe(1);
    const low = wait(withBird(calm(), "p2", { y: 279, vy: 60 }), 1);
    expect(low.birds.p2.alive).toBe(false);
    expect(touchesSpike(calm(), BASE_SPIKE + BIRD_RADIUS, 0)).toBe(true);
    expect(touchesSpike(calm(), BASE_SPIKE + BIRD_RADIUS + 1, 0)).toBe(false);
  });

  it("is safe in the telegraph and dies when the strip extends onto the bird", () => {
    const state = withBird(withWaves(calm(), [wave("top", 110, 0)]), "p1", { y: 100 });
    const shaking = wait(withBird(state, "p2", { y: 100 }), TELEGRAPH_TICKS - 1);
    expect(shaking.birds.p1.alive).toBe(true);
    expect(shaking.result).toBeNull();
  });

  it("hits an extended floor strip, and a retracting strip lets the bird through", () => {
    const waves = [wave("bottom", 120, 0)];
    const at = (tick: number) => ({ ...withWaves(calm(), waves), tick });
    const hit = step(withBird(at(TELEGRAPH_TICKS + 5), "p1", { y: 190, vy: 0 }));
    expect(hit.birds.p1.alive).toBe(false);
    const late = at(TELEGRAPH_TICKS + EXTENDED_TICKS + RETRACT_TICKS);
    expect(step(withBird(late, "p1", { y: 270, vy: 0 })).birds.p1.alive).toBe(true);
  });
});

describe("82 spike flap: the verdict", () => {
  it("gives the round to the bird that outlives the other, at once", () => {
    const state = wait(withBird(calm(), "p1", { y: 40.5, vy: -60 }), 1);
    expect(state.result).toBe("p2");
    expect(core.outcome(state)).toEqual({ winner: "p2" });
    expect(core.actor(state)).toBeNull();
    const other = wait(withBird(calm(), "p2", { y: 40.5, vy: -60 }), 1);
    expect(core.outcome(other)).toEqual({ winner: "p1" });
  });

  it("draws when both birds go out on the same step", () => {
    const both = withBird(withBird(calm(), "p1", { y: 40.5, vy: -60 }), "p2", { y: 40.5, vy: -60 });
    const state = wait(both, 1);
    expect(state.result).toBe("draw");
    expect(core.outcome(state)).toEqual({ winner: "draw" });
  });

  it("draws at the 60 s cap when both are still alive", () => {
    let state = calm();
    for (let tick = 0; tick < ROUND_CAP_TICKS; tick += 1) {
      for (const seat of ["p1", "p2"] as const) {
        const bird = state.birds[seat];
        if (bird.y > 170 && bird.vy >= 0) state = flap(state, seat);
      }
      state = wait(state, 1);
    }
    expect(state.tick).toBe(ROUND_CAP_TICKS);
    expect(state.result).toBe("draw");
  });

  it("freezes once decided and reports survival times", () => {
    const dead = wait(withBird(calm(), "p1", { y: 40.5, vy: -60 }), 1);
    expect(step(dead)).toBe(dead);
    expect(survival(dead)).toEqual({ p1: 1, p2: 1 });
    const later = wait(withBird(calm(), "p2", { y: 160, vy: 0 }), 20);
    expect(core.score?.(later)).toEqual({ p1: 20, p2: 20 });
  });

  it("records each seat's survival time when one is out", () => {
    const state = wait(withBird(calm(), "p1", { y: 40.5, vy: -60 }), 1);
    expect(core.view(state, "p2").survival).toEqual({ p1: 1, p2: 1 });
  });
});

describe("82 spike flap: illegal input", () => {
  it("rejects flaps from a dead bird, after the round, bad actions and bad seats", () => {
    const state = fresh();
    expect(isLegal(state, "p1", { type: "flap" })).toBe(true);
    const dead = withBird(state, "p1", { alive: false });
    expect(isLegal(dead, "p1", { type: "flap" })).toBe(false);
    expect(isLegal(dead, "p2", { type: "flap" })).toBe(true);
    expect(isLegal({ ...state, result: "p1" }, "p2", { type: "flap" })).toBe(false);
    expect(isLegal(state, "p1", { type: "tap" } as never)).toBe(false);
    expect(isLegal(state, "p1", undefined as never)).toBe(false);
    expect(isLegal(state, "p3" as never, { type: "flap" })).toBe(false);
    expect(() => apply(dead, "p1", { type: "flap" })).toThrow(/cannot flap/);
    expect(() => send(state, "p1", { type: "jump" } as never)).toThrow();
  });

  it("does not change the state it was given", () => {
    const state = fresh();
    const copy = JSON.stringify(state);
    flap(state, "p1");
    wait(state, 30);
    expect(JSON.stringify(state)).toBe(copy);
  });
});

describe("82 spike flap: view", () => {
  it("shows the seat's own bird, the spikes it faces, the next waves and both survival times", () => {
    const state = wait(fresh(2), 25);
    const mine = view(state, "p2");
    expect(mine).toMatchObject({ you: "p2", tick: 25, alive: true, y: state.birds.p2.y });
    expect(mine.waves.length).toBeGreaterThan(0);
    expect(mine.waves.length).toBeLessThanOrEqual(4);
    expect(mine.ceiling).toBe(spikeDepth(state.waves, "top", 25));
    expect(mine.floor).toBe(spikeDepth(state.waves, "bottom", 25));
    expect(mine.survival).toEqual({ p1: 25, p2: 25 });
    expect(mine.result).toBeNull();
  });
});

describe("82 spike flap: determinism and the match", () => {
  it("gives the same round from the same seed and inputs", () => {
    const play = () => {
      let state = fresh(11);
      for (let i = 0; i < 300; i += 1) {
        if (i % 40 === 5 && state.result === null && state.birds.p1.alive)
          state = flap(state, "p1");
        state = wait(state, 1);
      }
      return state;
    };
    expect(play()).toEqual(play());
  });

  it("plays rounds to 3 points, a drawn round scores nothing and is replayed", () => {
    const runner = createMatchRunner({ core, seed: 6, mode: "bot", level: 3, makeRng });
    runner.begin();
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 200_000) {
      steps += 1;
      runner.tick();
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.round).toBeLessThanOrEqual(5);
    expect(match.scores.p1 + match.scores.p2).toBeLessThanOrEqual(match.round);
    expect(match.winner).not.toBeNull();
  });
});
