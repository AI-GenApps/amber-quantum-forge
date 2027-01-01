import { QualityGovernor } from "@city-drive/app/src/perf/governor";
import type { QualitySetting } from "./storage";

export interface Tier {
  level: "high" | "low";
  /** Largest device pixel ratio rendered. */
  ratio: number;
}

export const TIERS: readonly Tier[] = [
  { level: "high", ratio: 2 },
  { level: "high", ratio: 1.25 },
  { level: "low", ratio: 1.25 },
  { level: "low", ratio: 1 },
];
const LOW_TIER = 2;

export interface Device {
  coarsePointer: boolean;
  memory: number | undefined;
  cores: number | undefined;
}

export function startsLow(device: Device): boolean {
  return (
    device.coarsePointer ||
    (device.memory !== undefined && device.memory <= 4) ||
    (device.cores !== undefined && device.cores <= 4)
  );
}

export interface Quality {
  readonly tier: Tier;
  choose(setting: QualitySetting): void;
  /** Feed one frame time in ms. True when the tier changed. */
  record(frameMs: number): boolean;
}

export function createQuality(setting: QualitySetting, device: Device): Quality {
  const start = startsLow(device) ? LOW_TIER : 0;
  let chosen = setting;
  let governor = new QualityGovernor({ tiers: TIERS.length, start, ceiling: 0 });
  return {
    get tier() {
      const index = chosen === "auto" ? governor.tier : chosen === "high" ? 0 : LOW_TIER;
      return TIERS[index] as Tier;
    },
    choose(next) {
      if (next === "auto" && chosen !== "auto")
        governor = new QualityGovernor({ tiers: TIERS.length, start, ceiling: 0 });
      chosen = next;
    },
    record(frameMs) {
      return chosen === "auto" && governor.record(frameMs) !== undefined;
    },
  };
}
