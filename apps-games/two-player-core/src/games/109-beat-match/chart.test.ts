import { describe, expect, it } from "vitest";
import {
  BEAT_TICKS,
  BEATS,
  LEAD_IN_TICKS,
  MAX_RUN,
  planChart,
  SCROLL_TICKS,
  songEnd,
  TICKS_PER_SECOND,
} from "./chart";
import { makeRng } from "./helpers.testkit";

describe("109 beat match: chart", () => {
  it("has 64 beats at 108 BPM after a 3 s lead-in", () => {
    expect(BEATS).toBe(64);
    expect(BEAT_TICKS).toBeCloseTo(33.33, 1);
    const chart = planChart(makeRng(1));
    expect(chart[0]?.at).toBeGreaterThanOrEqual(LEAD_IN_TICKS);
    const last = chart.at(-1);
    expect(last?.at).toBeLessThanOrEqual(LEAD_IN_TICKS + Math.round(63 * BEAT_TICKS));
    expect(songEnd(chart)).toBe((last?.at ?? 0) + TICKS_PER_SECOND);
    expect(songEnd([])).toBe(LEAD_IN_TICKS + TICKS_PER_SECOND);
    // The first note scrolls in after the song starts.
    expect(LEAD_IN_TICKS).toBeGreaterThanOrEqual(SCROLL_TICKS);
  });

  it("is the same chart for the same seed and differs between seeds", () => {
    expect(planChart(makeRng(5))).toEqual(planChart(makeRng(5)));
    expect(planChart(makeRng(5))).not.toEqual(planChart(makeRng(6)));
  });

  it("numbers notes in order and keeps them sorted by time", () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const chart = planChart(makeRng(seed));
      chart.forEach((note, index) => {
        expect(note.id).toBe(index);
        if (index > 0) expect(note.at).toBeGreaterThanOrEqual(chart[index - 1]?.at ?? 0);
      });
    }
  });

  it("never runs more than 4 notes in a row in a lane, and mixes lanes, doubles and gaps", () => {
    let doubles = 0;
    let empty = 0;
    let lanes = [0, 0];
    for (let seed = 1; seed <= 60; seed += 1) {
      const chart = planChart(makeRng(seed));
      const byBeat = new Map<number, number[]>();
      for (const note of chart) byBeat.set(note.at, [...(byBeat.get(note.at) ?? []), note.lane]);
      const run = [0, 0];
      for (let beat = 0; beat < BEATS; beat += 1) {
        const here = byBeat.get(LEAD_IN_TICKS + Math.round(beat * BEAT_TICKS)) ?? [];
        if (here.length === 2) doubles += 1;
        if (here.length === 0) empty += 1;
        for (const lane of [0, 1] as const) {
          run[lane] = here.includes(lane) ? (run[lane] ?? 0) + 1 : 0;
          expect(run[lane]).toBeLessThanOrEqual(MAX_RUN);
          lanes = lanes.map((n, i) => n + (here.includes(i) ? 1 : 0));
        }
      }
    }
    const beats = 60 * BEATS;
    expect(doubles / beats).toBeGreaterThan(0.05);
    expect(doubles / beats).toBeLessThan(0.15);
    expect(empty / beats).toBeGreaterThan(0.15);
    expect(empty / beats).toBeLessThan(0.3);
    expect(Math.abs((lanes[0] ?? 0) - (lanes[1] ?? 0)) / beats).toBeLessThan(0.05);
  });
});
