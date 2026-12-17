import { describe, expect, it } from "vitest";
import { HOLD_STEPS, LATE_AT, TELEGRAPH, THRUST_STEPS } from "./constants";
import { col, floor, makeRng, row, standing, waveOn } from "./helpers.testkit";
import {
  hasEscape,
  isHit,
  lethalTiles,
  phaseOf,
  reachOf,
  rollLines,
  rollWave,
  settingAt,
} from "./waves";

const none = floor([]);

describe("88 spike grid: waves", () => {
  it("reaches a whole row or column from either end", () => {
    expect(reachOf(row(1), [])).toEqual([0, 1, 2, 3].map((c) => ({ col: c, row: 1 })));
    expect(reachOf(row(1, "end"), [])).toEqual([3, 2, 1, 0].map((c) => ({ col: c, row: 1 })));
    expect(reachOf(col(2), [])).toEqual([0, 1, 2, 3].map((r) => ({ col: 2, row: r })));
    expect(reachOf(col(2, "end"), [])[0]).toEqual({ col: 2, row: 3 });
  });

  it("stops at the first stone: the tiles behind it are safe", () => {
    const stones = [{ col: 2, row: 1 }];
    expect(reachOf(row(1), stones)).toEqual([
      { col: 0, row: 1 },
      { col: 1, row: 1 },
    ]);
    expect(reachOf(row(1, "end"), stones)).toEqual([{ col: 3, row: 1 }]);
    expect(reachOf(col(2), stones)).toEqual([{ col: 2, row: 0 }]);
    expect(reachOf(row(0), stones)).toHaveLength(4);
  });

  it("moves through telegraph, thrust, hold and done", () => {
    const wave = waveOn(none, [row(0)], 10);
    expect(phaseOf(wave, 10)).toEqual({ phase: "telegraph", left: TELEGRAPH });
    expect(phaseOf(wave, 10 + TELEGRAPH - 1)).toEqual({ phase: "telegraph", left: 1 });
    expect(phaseOf(wave, 10 + TELEGRAPH)).toEqual({ phase: "thrust", left: THRUST_STEPS });
    expect(phaseOf(wave, 10 + TELEGRAPH + THRUST_STEPS)).toEqual({
      phase: "hold",
      left: HOLD_STEPS,
    });
    expect(phaseOf(wave, 10 + TELEGRAPH + THRUST_STEPS + HOLD_STEPS)).toBeNull();
  });

  it("sweeps the spikes across the line during the thrust, then holds every tile", () => {
    const wave = waveOn(none, [row(2)], 0);
    expect(lethalTiles(wave, TELEGRAPH - 1)).toEqual([]);
    expect(lethalTiles(wave, TELEGRAPH)).toEqual([]);
    expect(lethalTiles(wave, TELEGRAPH + 2)).toEqual([{ col: 0, row: 2 }]);
    expect(lethalTiles(wave, TELEGRAPH + 8)).toHaveLength(4);
    expect(lethalTiles(wave, TELEGRAPH + THRUST_STEPS)).toHaveLength(4);
    expect(lethalTiles(wave, TELEGRAPH + THRUST_STEPS + HOLD_STEPS)).toEqual([]);
  });

  it("hits a hopper on a lethal tile, or on either tile of its hop", () => {
    const lethal = [{ col: 1, row: 1 }];
    expect(isHit(standing(1, 1), lethal)).toBe(true);
    expect(isHit(standing(2, 1), lethal)).toBe(false);
    expect(isHit({ ...standing(1, 2), hop: { col: 1, row: 1, left: 4 } }, lethal)).toBe(true);
    expect(isHit({ ...standing(1, 1), hop: { col: 1, row: 2, left: 4 } }, lethal)).toBe(true);
    expect(isHit({ ...standing(0, 1), hop: { col: 0, row: 2, left: 4 } }, lethal)).toBe(false);
  });

  it("rolls lines that never share a row or column", () => {
    for (let seed = 1; seed < 40; seed += 1) {
      const [a, b] = rollLines(2, makeRng(seed));
      expect(a && b && a.axis === b.axis && a.index === b.index).toBe(false);
    }
    expect(rollLines(1, makeRng(1))).toHaveLength(1);
  });

  it("speeds up after 20 s", () => {
    expect(settingAt(LATE_AT - 1)).toEqual({ interval: 96, telegraph: 60, lines: 1 });
    expect(settingAt(LATE_AT)).toEqual({ interval: 78, telegraph: 42, lines: 2 });
  });

  it("checks that a seat has a safe tile within one hop", () => {
    const reach = [reachOf(row(3), [])];
    expect(hasEscape(standing(1, 3), reach, [])).toBe(true);
    const stones = [
      { col: 0, row: 2 },
      { col: 2, row: 2 },
      { col: 1, row: 2 },
    ];
    expect(hasEscape(standing(1, 3), reach, stones)).toBe(false);
    // A hop in flight counts from where it lands.
    expect(hasEscape({ ...standing(1, 3), hop: { col: 1, row: 2, left: 3 } }, reach, [])).toBe(
      true,
    );
  });

  it("rerolls an unfair wave and never returns one the seats cannot escape", () => {
    const stones = [
      { col: 0, row: 2 },
      { col: 2, row: 2 },
      { col: 1, row: 2 },
    ];
    const hoppers = [standing(1, 3), standing(2, 0)] as const;
    for (let seed = 1; seed <= 100; seed += 1) {
      const wave = rollWave(1, 0, stones, hoppers, makeRng(seed));
      if (wave) expect(hoppers.every((h) => hasEscape(h, wave.reach, stones))).toBe(true);
    }
  });

  it("drops the wave when every line is unfair", () => {
    const stones = [
      { col: 0, row: 2 },
      { col: 2, row: 2 },
      { col: 1, row: 2 },
    ];
    // Every tile near the hopper is on a lethal line or stone from a stubborn generator.
    const stubborn = {
      pick: (items: readonly unknown[]) => items[0],
      int: () => 3,
    } as never;
    const hoppers = [standing(1, 3), standing(2, 0)] as const;
    expect(rollWave(1, 0, stones, hoppers, stubborn)).toBeNull();
  });

  it("uses two lines and a short telegraph after 20 s", () => {
    const wave = rollWave(1, LATE_AT, [], [standing(1, 3), standing(2, 0)], makeRng(3));
    expect(wave?.lines).toHaveLength(2);
    expect(wave?.telegraph).toBe(42);
  });
});
