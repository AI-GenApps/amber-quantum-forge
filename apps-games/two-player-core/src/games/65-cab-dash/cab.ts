import {
  CAB_LENGTH,
  CAR_LENGTH,
  CRASH_KEEP,
  CRUISE_ACCEL,
  CRUISE_SPEED,
  DT,
  JUMP_REST_TICKS,
  JUMP_TICKS,
  LANE_TICKS,
  LANES,
  LAUNCH_ACCEL,
  SPEED_CAP,
  STUMBLE_TICKS,
} from "./constants";
import type { Cab, CabEvent, SwipeDir, TrafficRow } from "./types";

export const startCab = (): Cab => ({
  z: 0,
  speed: 0,
  lane: 1,
  from: 1,
  shift: 0,
  queued: null,
  air: 0,
  rest: 0,
  stumble: 0,
  removed: [],
  crashes: 0,
});

/** The lane as a number: between two lanes while a change is under way. */
export const lanePosition = (cab: Cab): number =>
  cab.lane + ((cab.from - cab.lane) * cab.shift) / LANE_TICKS;

/** The lane whose cars the cab can hit: the nearer lane during a change. */
export const occupiedLane = (cab: Cab): number => Math.round(lanePosition(cab));

const DIR_STEP: Readonly<Record<"left" | "right", -1 | 1>> = { left: -1, right: 1 };

/** A swipe: lane changes need a free lane inside the road, jumps need to be on the ground and rested. */
export const swipe = (cab: Cab, dir: SwipeDir): Cab => {
  if (cab.stumble > 0) return cab;
  if (dir === "up") {
    return cab.air > 0 || cab.rest > 0 ? cab : { ...cab, air: JUMP_TICKS };
  }
  if (cab.air > 0) return cab;
  const step = DIR_STEP[dir];
  const target = cab.lane + step;
  if (target < 0 || target >= LANES) return cab;
  if (cab.shift > 0) return cab.queued === null ? { ...cab, queued: step } : cab;
  return { ...cab, from: cab.lane, lane: target, shift: LANE_TICKS };
};

const speedAfter = (speed: number): number =>
  Math.min(SPEED_CAP, speed + (speed < CRUISE_SPEED ? LAUNCH_ACCEL : CRUISE_ACCEL) * DT);

/** Counts a lane change down and starts the queued one when it ends. */
const shiftStep = (cab: Cab): Cab => {
  if (cab.shift === 0) return cab;
  const left = cab.shift - 1;
  if (left > 0) return { ...cab, shift: left };
  const queued = cab.queued;
  const target = queued === null ? -1 : cab.lane + queued;
  if (queued !== null && target >= 0 && target < LANES) {
    return { ...cab, from: cab.lane, lane: target, shift: LANE_TICKS, queued: null };
  }
  return { ...cab, shift: 0, queued: null };
};

/** Cars in the cab's lane that overlap its span now and have not been knocked away yet. */
const hits = (cab: Cab, rows: readonly TrafficRow[]): readonly number[] => {
  const lane = occupiedLane(cab);
  const found: number[] = [];
  rows.forEach((row, index) => {
    const overlaps = cab.z > row.z && cab.z - CAB_LENGTH < row.z + CAR_LENGTH;
    const key = index * LANES + lane;
    if (overlaps && row.lanes.includes(lane) && !cab.removed.includes(key)) found.push(key);
  });
  return found;
};

/** One fixed step of one cab: speed, distance, timers, landing and crashes. */
export const stepCab = (
  cab: Cab,
  rows: readonly TrafficRow[],
): { cab: Cab; events: readonly CabEvent[] } => {
  const events: CabEvent[] = [];
  const speed = speedAfter(cab.speed);
  let next: Cab = shiftStep({
    ...cab,
    speed,
    z: cab.z + speed * DT,
    rest: Math.max(0, cab.rest - 1),
    stumble: Math.max(0, cab.stumble - 1),
  });
  if (cab.air > 0) {
    next = { ...next, air: cab.air - 1 };
    if (next.air === 0) {
      next = { ...next, rest: JUMP_REST_TICKS };
      events.push("land");
    }
  }
  if (next.air > 0) return { cab: next, events };
  const struck = hits(next, rows);
  if (struck.length === 0) return { cab: next, events };
  events.push("crash");
  return {
    cab: {
      ...next,
      speed: next.speed * CRASH_KEEP,
      stumble: STUMBLE_TICKS,
      removed: [...next.removed, ...struck],
      crashes: next.crashes + 1,
    },
    events,
  };
};
