import type { Rng } from "@web-games/kit";
import type { Wall, Zone, ZoneKind } from "./types";

export const TICKS_PER_SECOND = 60;
export const CORRIDOR_WIDTH = 220;
/** Length of the runner along the corridor, in pt. */
export const RUNNER_LEN = 40;
/** Points per metre for the score. */
export const POINTS_PER_METRE = 40;

export const BASE_SPEED = 240;
export const MAX_SPEED = 480;
/** +6% every 10 s. */
export const SPEED_GROWTH = 1.06;
export const GROWTH_TICKS = 10 * TICKS_PER_SECOND;

/** A flip crosses the corridor in 0.18 s and the next one is allowed 0.1 s after landing. */
export const FLIP_TICKS = 11;
export const RECOVER_TICKS = 6;

/** A round with both runners still running after 60 s is a drawn replay. */
export const ROUND_CAP_TICKS = 60 * TICKS_PER_SECOND;

/** Zones within this distance ahead of the runner are in view. */
export const SIGHT = 360;
export const VIEW_ZONES = 8;

export const ZONE_MIN = 90;
export const ZONE_MAX = 200;
export const FIRST_ZONE_AT = 600;
/** Least distance between a zone and the next one on the same wall. */
export const SAME_WALL_GAP = 150;
/** Least travel time between a zone's end and the next zone on the other wall. */
export const OTHER_WALL_SECONDS = 0.75;

const GAP_SHARE = 0.55;

/** Speed in pt/s at a step. */
export const speedAtTick = (tick: number): number =>
  Math.min(MAX_SPEED, BASE_SPEED * SPEED_GROWTH ** Math.floor(tick / GROWTH_TICKS));

/** Distance travelled after `ticks` steps. */
export const distanceAtTick = (ticks: number): number => {
  let distance = 0;
  for (let tick = 0; tick < ticks; tick += 1) distance += speedAtTick(tick) / TICKS_PER_SECOND;
  return distance;
};

/** Speed in pt/s where the runners are when they have travelled `distance`. */
export const speedAtDistance = (distance: number): number => {
  let from = 0;
  for (let segment = 0; ; segment += 1) {
    const speed = speedAtTick(segment * GROWTH_TICKS);
    from += (speed * GROWTH_TICKS) / TICKS_PER_SECOND;
    if (distance < from || speed >= MAX_SPEED) return speed;
  }
};

/**
 * The zones of a round, from the round seed. The rule that keeps every zone beatable: after a zone
 * the next one on the other wall starts at least 0.75 s of travel later (so a flip fits in), and the
 * next one on the same wall at least 150 pt later. Zones never overlap in distance.
 */
export const planZones = (rng: Rng): readonly Zone[] => {
  const limit = distanceAtTick(ROUND_CAP_TICKS) + SIGHT + ZONE_MAX;
  const zones: Zone[] = [];
  let end = 0;
  let last: Wall | null = null;
  for (;;) {
    const wall = rng.int(2) as Wall;
    const gap =
      last === null
        ? FIRST_ZONE_AT + rng.range(0, 200)
        : wall === last
          ? SAME_WALL_GAP + rng.range(0, 200)
          : Math.ceil(OTHER_WALL_SECONDS * speedAtDistance(end)) + rng.range(0, 120);
    const start = (last === null ? 0 : end) + gap;
    if (start > limit) return zones;
    end = start + rng.range(ZONE_MIN, ZONE_MAX);
    const kind: ZoneKind = rng.chance(GAP_SHARE) ? "gap" : "spike";
    zones.push({ id: zones.length, wall, kind, start, end });
    last = wall;
  }
};

/** True when a runner on `wall` with its front at `distance + RUNNER_LEN` overlaps a zone there. */
export const hitsZone = (zones: readonly Zone[], wall: Wall, distance: number): boolean =>
  zones.some(
    (zone) => zone.wall === wall && zone.start < distance + RUNNER_LEN && zone.end > distance,
  );
