import type { Rng } from "@web-games/kit";
import {
  BASE_PERIOD_TICKS,
  BASE_ZONE,
  MIN_PERIOD_TICKS,
  MIN_ZONE,
  PERIOD_STEP_TICKS,
  ZONE_STEP,
} from "./config";
import type { Meter, MeterView } from "./types";

/** Marker position 0 to 1 for a phase: left to right in half a period, then back. */
export const markerPos = (period: number, phase: number): number => {
  const u = (((phase % period) + period) % period) / period;
  return u < 0.5 ? 2 * u : 2 - 2 * u;
};

export const periodFor = (passes: number): number =>
  Math.max(MIN_PERIOD_TICKS, BASE_PERIOD_TICKS - PERIOD_STEP_TICKS * passes);

export const zoneWidthFor = (passes: number): number =>
  Math.max(MIN_ZONE, BASE_ZONE - ZONE_STEP * passes);

/** A new meter for the next holder: faster and tighter after every pass, zone and start seeded. */
export const newMeter = (passes: number, rng: Rng): Meter => {
  const period = periodFor(passes);
  const zoneWidth = zoneWidthFor(passes);
  return {
    period,
    phase: rng.int(period),
    zoneStart: rng.float(0, 1 - zoneWidth),
    zoneWidth,
  };
};

/** True when the marker, `ahead` steps from now, is inside the green zone. */
export const inZoneAfter = (meter: Meter, ahead: number): boolean => {
  const pos = markerPos(meter.period, meter.phase + ahead);
  return pos >= meter.zoneStart && pos <= meter.zoneStart + meter.zoneWidth;
};

export const meterView = (meter: Meter): MeterView => ({
  pos: markerPos(meter.period, meter.phase),
  dir: meter.phase < meter.period / 2 ? 1 : -1,
  phase: meter.phase,
  period: meter.period,
  zoneStart: meter.zoneStart,
  zoneWidth: meter.zoneWidth,
  inZone: inZoneAfter(meter, 0),
});
