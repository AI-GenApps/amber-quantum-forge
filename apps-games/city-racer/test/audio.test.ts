// @vitest-environment node
import { describe, expect, it } from "vitest";
import { Cues } from "../src/audio/cues";
import { engineMix, Gearbox, heard, IDLE_RPM, knock, squeal, TOP_RPM } from "../src/audio/mapping";
import { makeSounds } from "../src/audio/synth";

const DT = 1 / 60;

describe("made sounds", () => {
  const sounds = makeSounds();
  const loops = {
    idle: sounds.engine[0],
    middle: sounds.engine[1],
    high: sounds.engine[2],
    squeal: sounds.squeal,
    wind: sounds.wind,
    scrape: sounds.scrape,
  };

  it.each(
    Object.entries({ ...loops, ...sounds.shots }),
  )("%s is audible and never clips", (_, d) => {
    let peak = 0;
    for (const v of d as Float32Array) peak = Math.max(peak, Number.isFinite(v) ? Math.abs(v) : 9);
    expect(peak).toBeGreaterThan(0.4);
    expect(peak).toBeLessThanOrEqual(0.91);
  });

  it.each(Object.entries(loops))("%s joins its own start without a click", (_, d) => {
    const data = d as Float32Array;
    let biggest = 0;
    for (let i = 1; i < data.length; i++)
      biggest = Math.max(biggest, Math.abs((data[i] as number) - (data[i - 1] as number)));
    expect(Math.abs((data[0] as number) - (data.at(-1) as number))).toBeLessThanOrEqual(biggest);
  });

  it.each(Object.entries(sounds.shots))("%s ends in silence", (_, data) => {
    expect(Math.abs(data.at(-1) as number)).toBeLessThan(0.02);
  });
});

describe("gearbox", () => {
  const speedUp = (box: Gearbox, from: number, to: number, seconds: number) => {
    const seen: { gear: number; rpm: number }[] = [];
    for (let t = 0; t < seconds; t += DT) {
      box.update(DT, from + ((to - from) * t) / seconds, to > from ? 1 : -1, false, false);
      seen.push({ gear: box.gear, rpm: box.rpm });
    }
    return seen;
  };

  it("goes up through the gears with the revs falling at each, and back down", () => {
    const box = new Gearbox();
    const up = speedUp(box, 0, 225, 9);
    expect(box.gear).toBe(5);
    const changes = up.filter((s, i) => i > 0 && s.gear !== up[i - 1]?.gear);
    expect(changes).toHaveLength(5);
    expect(up.every((s) => s.rpm >= IDLE_RPM && s.rpm <= TOP_RPM + 1)).toBe(true);
    speedUp(box, 225, 0, 4);
    expect(box.gear).toBe(0);
  });

  it("does not hunt between gears at a steady speed", () => {
    for (let kmh = 20; kmh < 225; kmh += 3) {
      const box = new Gearbox();
      let changes = 0;
      let last = -1;
      for (let i = 0; i < 300; i++) {
        box.update(DT, kmh + Math.sin(i / 5) * 2, 1, false, false);
        if (i > 20 && box.gear !== last) changes++;
        last = box.gear;
      }
      expect(changes, `${kmh} km/h`).toBeLessThanOrEqual(1);
    }
  });

  it("revs on the grid with the gas", () => {
    const box = new Gearbox();
    for (let i = 0; i < 60; i++) box.update(DT, 0, 1, true, false);
    expect(box.rpm).toBeGreaterThan(4000);
    for (let i = 0; i < 90; i++) box.update(DT, 0, 0, true, false);
    expect(box.rpm).toBeLessThan(1200);
  });
});

it("fades between engine loops without a dip or a jump", () => {
  for (let rpm = IDLE_RPM; rpm <= TOP_RPM; rpm += 50) {
    const power = engineMix(rpm).reduce((sum, m) => sum + m.gain ** 2, 0);
    expect(power).toBeCloseTo(1, 5);
  }
});

it("squeals in a slide and under hard braking, not when driving straight or parked", () => {
  expect(squeal(0.5, 120, false)).toBe(0);
  expect(squeal(10, 5, true)).toBe(0);
  expect(squeal(12, 100, false)).toBe(1);
  expect(squeal(0, 180, true)).toBeGreaterThan(0.1);
  expect(squeal(0, 180, true)).toBeLessThan(0.4);
});

it("makes harder knocks louder and ignores a brush", () => {
  expect(knock(1)).toBe(0);
  expect(knock(5)).toBeLessThan(knock(15));
  expect(knock(40)).toBe(1);
});

it("places other cars: near is louder, right is right, coming closer is higher", () => {
  const ear = { x: 0, z: 0, vx: 0, vz: 0, rx: 1, rz: 0 };
  const at = (x: number, vx = 0) => heard({ x, z: 0, vx, vz: 0 }, ear);
  expect(at(5).gain).toBeGreaterThan(at(30).gain);
  expect(at(95).gain).toBe(0);
  expect(at(20).pan).toBeGreaterThan(0.5);
  expect(at(-20).pan).toBeLessThan(-0.5);
  expect(at(20, -40).rate).toBeGreaterThan(1);
  expect(at(20, 40).rate).toBeLessThan(1);
});

describe("cues", () => {
  const hud = (change: object = {}) => ({
    countdown: 0,
    go: false,
    lap: 1,
    banner: undefined,
    race: { lap: 1, laps: 3 },
    ...change,
  });

  it("counts down, starts, and marks laps and the finish once each", () => {
    const cues = new Cues();
    const heardAll = [
      hud({ countdown: 3 }),
      hud({ countdown: 3 }),
      hud({ countdown: 2 }),
      hud({ countdown: 1 }),
      hud({ go: true }),
      hud({ go: true }),
      hud(),
      hud({ race: { lap: 2, laps: 3 } }),
      hud({ race: { lap: 3, laps: 3 } }),
    ].flatMap((h) => cues.next("race", h, undefined));
    expect(heardAll).toEqual(["count", "count", "count", "go", "lap", "finalLap"]);
    const end = hud({ race: { lap: 3, laps: 3 } });
    expect(cues.next("race", end, 1)).toEqual(["win"]);
    expect(cues.next("race", end, 1)).toEqual([]);
    expect(cues.next("results", end, 1)).toEqual([]);
  });

  it("is quiet on the title, and ready again for the next race", () => {
    const cues = new Cues();
    cues.next("race", hud({ race: { lap: 3, laps: 3 } }), 2);
    expect(cues.next("title", hud({ countdown: 3 }), undefined)).toEqual([]);
    expect(cues.next("race", hud({ countdown: 3 }), undefined)).toEqual(["count"]);
  });

  it("marks a time-trial lap, and a best one more so", () => {
    const cues = new Cues();
    const lap = (best: boolean) => hud({ race: undefined, banner: { time: 60, best } });
    expect(cues.next("race", lap(false), undefined)).toEqual(["lap"]);
    cues.next("race", hud({ race: undefined }), undefined);
    expect(cues.next("race", lap(true), undefined)).toEqual(["win"]);
  });
});
