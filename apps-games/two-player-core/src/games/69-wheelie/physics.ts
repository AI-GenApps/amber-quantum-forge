import { CAP_STEPS, DT, LEAD_IN_STEPS, LIFT_ANGLE, LOOP_ANGLE, PHYSICS, PIVOT } from "./constants";
import type { Bike } from "./types";

export const newBike = (): Bike => ({
  a: 0,
  w: 0,
  throttle: false,
  brake: false,
  phase: "flat",
  upAt: null,
  time: 0,
});

export const isDone = (bike: Bike): boolean => bike.phase !== "flat" && bike.phase !== "up";

/** Time held so far in steps: live while up, final once the run is over. */
export const heldSteps = (bike: Bike, tick: number): number =>
  bike.phase === "up" && bike.upAt !== null ? Math.min(tick - bike.upAt, CAP_STEPS) : bike.time;

/** One step of pitch physics. Before the first lift there is no gravity and the nose cannot go below 0. */
export const stepPitch = (bike: Bike, gust: number): Bike => {
  const up = bike.phase === "up";
  const push = (bike.throttle ? PHYSICS.throttle : 0) - (bike.brake ? PHYSICS.brake : 0);
  const gravity = up ? PHYSICS.gravity * (bike.a - PIVOT) : 0;
  let w = bike.w + gust;
  w += (push + gravity - PHYSICS.drag * w) * DT;
  let a = bike.a + w * DT;
  if (!up && a < 0) {
    a = 0;
    w = Math.max(0, w);
  }
  return { ...bike, a, w };
};

/** What the new angle means for the run: lift, land, loop out, hit the cap, or miss the lead-in. */
export const settleRun = (bike: Bike, tick: number): Bike => {
  if (bike.phase === "flat") {
    if (bike.a >= LIFT_ANGLE) return { ...bike, phase: "up", upAt: tick };
    return tick >= LEAD_IN_STEPS ? { ...bike, phase: "missed", time: 0 } : bike;
  }
  if (bike.phase !== "up" || bike.upAt === null) return bike;
  const held = tick - bike.upAt;
  if (bike.a < LIFT_ANGLE) return { ...bike, phase: "landed", time: held };
  if (bike.a >= LOOP_ANGLE) return { ...bike, phase: "over", time: held };
  if (held >= CAP_STEPS) return { ...bike, phase: "capped", time: CAP_STEPS };
  return bike;
};

/** The round is over at 25 s: runs still going score what they have, a bike still flat has no time. */
export const closeRun = (bike: Bike, tick: number): Bike => {
  if (bike.phase === "up") return { ...bike, phase: "capped", time: heldSteps(bike, tick) };
  return bike.phase === "flat" ? { ...bike, phase: "missed", time: 0 } : bike;
};
