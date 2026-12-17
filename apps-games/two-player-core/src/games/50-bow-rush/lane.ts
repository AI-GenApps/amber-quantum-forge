import {
  ARROW_RANGE,
  ARROW_STEP,
  HIT_SLACK,
  LANE_WIDTH,
  LOAD_STEPS,
  RELOAD_STEPS,
  RESPAWN_STEPS,
  ROWS,
  STEPS_PER_SECOND,
} from "./constants";
import { respawnDisc } from "./schedule";
import type { Arrow, Disc, Lane } from "./types";

const rowSpec = (row: number) => {
  const spec = ROWS[row];
  if (!spec) throw new Error(`bow rush: no row ${row}`);
  return spec;
};

/** One step of a disc: it drifts and bounces between the lane edges, or waits to come back. */
const moveDisc = (disc: Disc, tick: number, schedule: number): Disc => {
  if (!disc.alive) return tick >= disc.respawnAt ? respawnDisc(schedule, disc) : disc;
  const { radius, speed } = rowSpec(disc.row);
  let x = disc.x + (disc.dir * speed) / STEPS_PER_SECOND;
  let dir = disc.dir;
  if (x >= LANE_WIDTH - radius) {
    x = LANE_WIDTH - radius;
    dir = -1;
  } else if (x <= radius) {
    x = radius;
    dir = 1;
  }
  return { ...disc, x, dir };
};

/** Whether an arrow at `x` hits the disc: its centre within the radius plus a small slack. */
export const arrowHits = (disc: Disc, x: number): boolean =>
  disc.alive && Math.abs(disc.x - x) <= rowSpec(disc.row).radius + HIT_SLACK;

/** The first disc the arrow crosses this step, from the lowest row up, or null. */
const crossing = (discs: readonly Disc[], arrow: Arrow, flown: number): Disc | null => {
  for (const disc of discs) {
    const { height } = rowSpec(disc.row);
    if (arrow.flown < height && height <= flown && arrowHits(disc, arrow.x)) return disc;
  }
  return null;
};

export interface LaneStep {
  readonly lane: Lane;
  /** Targets scored this step. */
  readonly gained: number;
}

/** Advances one seat's lane by one step: the discs drift, the arrow flies, hits pop discs. */
export const stepLane = (lane: Lane, tick: number, schedule: number): LaneStep => {
  let discs = lane.discs.map((disc) => moveDisc(disc, tick, schedule));
  let { arrow, readyAt, hits } = lane;
  let gained = 0;
  if (arrow) {
    const flown = arrow.flown + ARROW_STEP;
    const hit = crossing(discs, arrow, flown);
    if (hit) {
      gained = rowSpec(hit.row).value;
      hits += 1;
      discs = discs.map((disc) =>
        disc === hit ? { ...disc, alive: false, respawnAt: tick + RESPAWN_STEPS } : disc,
      );
      arrow = null;
    } else if (flown > ARROW_RANGE) {
      arrow = null;
    } else {
      arrow = { x: arrow.x, flown };
    }
    if (arrow === null) readyAt = tick + RELOAD_STEPS;
  }
  return {
    lane: { ...lane, discs, arrow, readyAt, hits, targets: lane.targets + gained },
    gained,
  };
};

/** Whether a release at `tick` fires an arrow: drawn long enough, no arrow flying, reloaded. */
export const isLoaded = (lane: Lane, tick: number): boolean =>
  lane.drawStart !== null &&
  lane.arrow === null &&
  tick >= lane.readyAt &&
  tick - lane.drawStart >= LOAD_STEPS;
