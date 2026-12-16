import type { Seat } from "../../match/seats";
import {
  BACK_PER_TICK,
  COOLDOWN_TICKS,
  EDGE_Y,
  HOLD_TICKS,
  OUT_PER_TICK,
  SLIDE_MAX,
  SLIDE_MIN,
  SLIDE_PER_TICK,
  TONGUE_REACH,
} from "./constants";
import type { Frog, Point, Tongue } from "./types";

export const IDLE_TONGUE: Tongue = { phase: "idle", len: 0, hold: 0, scored: false };

export const clampSlide = (x: number): number => Math.min(SLIDE_MAX, Math.max(SLIDE_MIN, x));

export const newFrog = (x: number): Frog => ({
  x,
  targetX: x,
  tongue: IDLE_TONGUE,
  cooldown: 0,
  stun: 0,
});

/** Where a seat's tongue tip is in the world: straight toward the far edge from the frog. */
export const tipOf = (seat: Seat, frog: Frog): Point => ({
  x: frog.x,
  y: seat === "p1" ? EDGE_Y.p1 - frog.tongue.len : EDGE_Y.p2 + frog.tongue.len,
});

export const canShoot = (frog: Frog): boolean =>
  frog.tongue.phase === "idle" && frog.cooldown === 0 && frog.stun === 0;

export const shoot = (frog: Frog): Frog => ({
  ...frog,
  tongue: { phase: "out", len: 0, hold: 0, scored: false },
});

/** A scoring tongue pulls back at once. */
export const retract = (frog: Frog): Frog => ({
  ...frog,
  tongue: { ...frog.tongue, phase: "back", hold: 0, scored: true },
});

const slide = (frog: Frog): Frog => {
  if (frog.tongue.phase !== "idle" || frog.stun > 0) return frog;
  const gap = frog.targetX - frog.x;
  const x =
    Math.abs(gap) <= SLIDE_PER_TICK ? frog.targetX : frog.x + Math.sign(gap) * SLIDE_PER_TICK;
  return { ...frog, x };
};

/** Moves the tongue one step along its out, hold and back phases. `empty` is true when an unscored shot ends. */
const moveTongue = (frog: Frog): { frog: Frog; empty: boolean } => {
  const { tongue } = frog;
  if (tongue.phase === "out") {
    const len = Math.min(TONGUE_REACH, tongue.len + OUT_PER_TICK);
    const next: Tongue =
      len >= TONGUE_REACH
        ? { ...tongue, phase: "hold", len, hold: HOLD_TICKS }
        : { ...tongue, len };
    return { frog: { ...frog, tongue: next }, empty: false };
  }
  if (tongue.phase === "hold") {
    const hold = tongue.hold - 1;
    const next: Tongue = hold <= 0 ? { ...tongue, phase: "back", hold: 0 } : { ...tongue, hold };
    return { frog: { ...frog, tongue: next }, empty: false };
  }
  if (tongue.phase === "back") {
    const len = tongue.len - BACK_PER_TICK;
    if (len > 0) return { frog: { ...frog, tongue: { ...tongue, len } }, empty: false };
    return {
      frog: { ...frog, tongue: IDLE_TONGUE, cooldown: COOLDOWN_TICKS },
      empty: !tongue.scored,
    };
  }
  return { frog, empty: false };
};

/** One fixed step for a frog: stun and cooldown count down, it slides, its tongue moves. */
export const stepFrog = (frog: Frog): { frog: Frog; empty: boolean } => {
  const counted: Frog = {
    ...frog,
    stun: Math.max(0, frog.stun - 1),
    cooldown: frog.tongue.phase === "idle" ? Math.max(0, frog.cooldown - 1) : frog.cooldown,
  };
  return moveTongue(slide(counted));
};
