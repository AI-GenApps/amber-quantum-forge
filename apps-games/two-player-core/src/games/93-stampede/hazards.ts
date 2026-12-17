import {
  GAP_END,
  GAP_SHRINK_STEPS,
  GAP_SLACK,
  GAP_START,
  HAZARD_KINDS,
  HORIZON_STEPS,
  KIND_NAMES,
  LANE_HALF,
  RUNNER_HALF,
  SPEED_STEP_RISE,
  SPEED_STEP_STEPS,
  STEPS_PER_SECOND,
  TELEGRAPH_STEPS,
} from "./constants";
import { unit } from "./hash";
import type { Hazard, HazardView } from "./types";

/** Steps between two arrivals when the earlier one arrives at `at`: shrinks from 1.4 s to 0.9 s over 40 s. */
export const baseGap = (at: number): number =>
  Math.round(GAP_START - (GAP_START - GAP_END) * Math.min(1, at / GAP_SHRINK_STEPS));

/** Speed of a hazard that arrives at `at`: +10% every 20 s. */
export const speedAt = (kind: Hazard["kind"], at: number): number =>
  HAZARD_KINDS[kind].speed * (1 + SPEED_STEP_RISE * Math.floor(at / SPEED_STEP_STEPS));

/** Hazard number `id`, arriving at `arrive`. Side and kind come only from the seed. */
export const makeHazard = (seed: number, id: number, arrive: number): Hazard => {
  const kind = KIND_NAMES[Math.floor(unit(seed, id, 1) * KIND_NAMES.length)] ?? "boulder";
  return {
    id,
    side: unit(seed, id, 0) < 0.5 ? "left" : "right",
    kind,
    arrive,
    speed: speedAt(kind, arrive),
  };
};

/** The arrival of the hazard after the one at `at`: always at least the base gap, so never below 0.9 s. */
export const nextArrival = (seed: number, id: number, at: number): number =>
  at + baseGap(at) + Math.floor(unit(seed, id, 2) * (GAP_SLACK + 1));

const stepsFor = (distance: number, speed: number): number =>
  Math.ceil((distance / speed) * STEPS_PER_SECOND);

/** The step the hazard enters the lane, 180 pt out. */
export const enterStep = (hazard: Hazard): number =>
  hazard.arrive - stepsFor(LANE_HALF, hazard.speed);

/** The step the arrow and dust first show. */
export const telegraphStep = (hazard: Hazard): number => enterStep(hazard) - TELEGRAPH_STEPS;

/** Reach of a hit: the runner's x range plus the hazard's radius. */
export const hitDistance = (hazard: Hazard): number =>
  RUNNER_HALF + HAZARD_KINDS[hazard.kind].radius;

/** The step after which the hazard is behind the runner and counts as cleared. */
export const passStep = (hazard: Hazard): number =>
  hazard.arrive + stepsFor(hitDistance(hazard), hazard.speed);

/** Distance in points from the hazard centre to the runner at `tick` (negative once past). */
export const distanceAt = (hazard: Hazard, tick: number): number =>
  (hazard.speed * (hazard.arrive - tick)) / STEPS_PER_SECOND;

/** Whether the hazard overlaps the runner's x range at `tick`. */
export const overlaps = (hazard: Hazard, tick: number): boolean =>
  Math.abs(distanceAt(hazard, tick)) <= hitDistance(hazard);

/** Makes hazards until the list reaches 10 s past `tick`. */
export const extendHazards = (
  hazards: readonly Hazard[],
  nextId: number,
  nextArrive: number,
  tick: number,
  seed: number,
): { hazards: readonly Hazard[]; nextId: number; nextArrive: number } => {
  const made: Hazard[] = [];
  let id = nextId;
  let arrive = nextArrive;
  while (arrive <= tick + HORIZON_STEPS) {
    made.push(makeHazard(seed, id, arrive));
    arrive = nextArrival(seed, id, arrive);
    id += 1;
  }
  return made.length === 0
    ? { hazards, nextId, nextArrive }
    : { hazards: [...hazards, ...made], nextId: id, nextArrive: arrive };
};

export const hazardView = (hazard: Hazard, tick: number): HazardView => {
  const distance = distanceAt(hazard, tick);
  return {
    id: hazard.id,
    side: hazard.side,
    kind: hazard.kind,
    speed: hazard.speed,
    eta: hazard.arrive - tick,
    x: hazard.side === "left" ? -distance : distance,
    telegraph: tick < enterStep(hazard),
  };
};
