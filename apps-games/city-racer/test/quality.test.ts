// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createQuality, type Device, type Quality, TIERS } from "../src/game/quality";

const desktop: Device = { coarsePointer: false, memory: 8, cores: 8 };
const phone: Device = { coarsePointer: true, memory: 8, cores: 8 };
/** iPhones and iPads do not report memory. */
const iphone: Device = { coarsePointer: true, memory: undefined, cores: 6 };

const name = (q: Quality) => `${q.tier.level} ${q.tier.ratio}`;

/** Feed `ms` frames of one length, and list the tiers passed through. */
function run(quality: Quality, frameMs: number, ms: number): string[] {
  const seen: string[] = [];
  for (let t = 0; t < ms; t += frameMs) if (quality.record(frameMs)) seen.push(name(quality));
  return seen;
}

/** Feed frames of one length until the tier changes, and say which it became. */
function untilChange(quality: Quality, frameMs: number): string {
  for (let t = 0; t < 60_000; t += frameMs) if (quality.record(frameMs)) return name(quality);
  return "no change";
}

describe("the automatic choice", () => {
  it.each([
    ["a mouse device", desktop, "high 1.5"],
    ["a touch device", phone, "medium 1.25"],
    ["an iPhone", iphone, "medium 1.25"],
    ["4 GB of memory", { ...desktop, memory: 4 }, "low 1"],
    ["4 cores", { ...phone, cores: 4 }, "low 1"],
  ] as const)("starts %s on the right tier", (_label, device, tier) => {
    expect(name(createQuality("auto", device))).toBe(tier);
  });

  it("keeps a setting over the device", () => {
    expect(name(createQuality("high", phone))).toBe("high 1.5");
    expect(name(createQuality("medium", desktop))).toBe("medium 1.25");
    expect(name(createQuality("low", desktop))).toBe("low 1");
  });

  it("has six steps", () => {
    expect(TIERS.map((t) => `${t.level} ${t.ratio}`)).toEqual([
      "high 1.5",
      "high 1",
      "medium 1.25",
      "medium 1",
      "low 1",
      "low 0.8",
    ]);
  });
});

describe("the governor", () => {
  it("drops one step after slow frames, and measures afresh", () => {
    const quality = createQuality("auto", desktop);
    expect(run(quality, 50, 2500)).toEqual(["high 1"]);
  });

  it("goes down to the bottom if frames stay slow", () => {
    const quality = createQuality("auto", desktop);
    expect(run(quality, 50, 60_000).at(-1)).toBe("low 0.8");
  });

  it("does not climb back to a step that failed straight after a climb", () => {
    const quality = createQuality("auto", desktop);
    expect(untilChange(quality, 50)).toBe("high 1");
    // Ten seconds of fast frames earn one step back.
    expect(untilChange(quality, 10)).toBe("high 1.5");
    expect(untilChange(quality, 50)).toBe("high 1");
    expect(untilChange(quality, 10)).toBe("no change");
  });

  it("never takes a touch device above Medium", () => {
    const quality = createQuality("auto", phone);
    expect(run(quality, 10, 300_000)).toEqual([]);
    expect(name(quality)).toBe("medium 1.25");
  });

  it("leaves a chosen setting alone", () => {
    const quality = createQuality("high", desktop);
    expect(run(quality, 50, 30_000)).toEqual([]);
  });
});
