import { QualityGovernor } from "@city-drive/app/src/perf/governor";
import type { QualitySetting } from "./storage";

export interface Tier {
  level: "high" | "medium" | "low";
  /** Largest device pixel ratio rendered. */
  ratio: number;
}

export const TIERS: readonly Tier[] = [
  { level: "high", ratio: 1.5 },
  { level: "high", ratio: 1 },
  { level: "medium", ratio: 1.25 },
  { level: "medium", ratio: 1 },
  { level: "low", ratio: 1 },
  { level: "low", ratio: 0.8 },
];

const FIXED: Record<Exclude<QualitySetting, "auto">, number> = { high: 0, medium: 2, low: 4 };

export interface Device {
  coarsePointer: boolean;
  memory: number | undefined;
  cores: number | undefined;
}

const weak = (device: Device) =>
  (device.memory !== undefined && device.memory <= 4) ||
  (device.cores !== undefined && device.cores <= 4);

/** True when the device should not start on High. */
export function startsLow(device: Device): boolean {
  return device.coarsePointer || weak(device);
}

export interface Quality {
  readonly tier: Tier;
  choose(setting: QualitySetting): void;
  /** Feed one frame time in ms. True when the tier changed. */
  record(frameMs: number): boolean;
}

export function createQuality(setting: QualitySetting, device: Device): Quality {
  const start = weak(device) ? FIXED.low : device.coarsePointer ? FIXED.medium : FIXED.high;
  // A phone or tablet never climbs to High by itself.
  const ceiling = device.coarsePointer ? FIXED.medium : FIXED.high;
  const governed = () => new QualityGovernor({ tiers: TIERS.length, start, ceiling });
  let chosen = setting;
  let governor = governed();
  return {
    get tier() {
      return TIERS[chosen === "auto" ? governor.tier : FIXED[chosen]] as Tier;
    },
    choose(next) {
      if (next === "auto" && chosen !== "auto") governor = governed();
      chosen = next;
    },
    record(frameMs) {
      if (chosen !== "auto" || governor.record(frameMs) === undefined) return false;
      governor.restartWindow();
      return true;
    },
  };
}
