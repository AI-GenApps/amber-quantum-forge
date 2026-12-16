import type { PerSeat, Seat } from "../../match/seats";
import {
  DAZE_STEPS,
  MOUSE_RADIUS,
  PAW_GAP_EARLY,
  PAW_GAP_FULL_AT,
  PAW_GAP_LATE,
  PAW_HOLD,
  PAW_MAX_ALIVE,
  PAW_MAX_Y,
  PAW_MIN_Y,
  PAW_RADIUS,
  PAW_REACH,
  PAW_REACH_STEPS,
  PAW_RETRACT,
  PAW_TELEGRAPH,
  PAW_TOTAL,
  YARD_W,
} from "./constants";
import { unit } from "./hash";
import type { Cheese, Mouse, Paw, PawPhase, PawView } from "./types";

export const pawAge = (paw: Paw, tick: number): number => tick - paw.born;

export const pawAlive = (paw: Paw, tick: number): boolean => pawAge(paw, tick) < PAW_TOTAL;

export const pawPhase = (age: number): PawPhase => {
  if (age < PAW_TELEGRAPH) return "telegraph";
  if (age < PAW_TELEGRAPH + PAW_REACH_STEPS) return "reach";
  if (age < PAW_TELEGRAPH + PAW_REACH_STEPS + PAW_HOLD) return "hold";
  return "retract";
};

/** How far out the arm is, 0 (hidden) to 1 (full reach). */
export const pawExtension = (age: number): number => {
  const phase = pawPhase(age);
  if (phase === "telegraph") return 0;
  if (phase === "reach") return (age - PAW_TELEGRAPH) / PAW_REACH_STEPS;
  if (phase === "hold") return 1;
  return Math.max(0, 1 - (age - PAW_TELEGRAPH - PAW_REACH_STEPS - PAW_HOLD) / PAW_RETRACT);
};

/** The head centre, or null while the paw is only a floor strip. At full reach it sits 210 from its wall. */
export const pawHead = (paw: Paw, tick: number): Cheese | null => {
  const ext = pawExtension(pawAge(paw, tick));
  if (ext <= 0) return null;
  // the head slides in from just beyond the wall, so it is only a hazard once it is in the yard
  const travel = ext * (PAW_REACH + PAW_RADIUS) - PAW_RADIUS;
  return { x: paw.side === "left" ? travel : YARD_W - travel, y: paw.y };
};

/** The floor strip a paw sweeps: where a mouse is in danger once the paw reaches. */
export const pawStrip = (paw: Paw): { x0: number; x1: number; y0: number; y1: number } => ({
  x0: paw.side === "left" ? 0 : YARD_W - PAW_REACH - PAW_RADIUS,
  x1: paw.side === "left" ? PAW_REACH + PAW_RADIUS : YARD_W,
  y0: paw.y - PAW_RADIUS - MOUSE_RADIUS,
  y1: paw.y + PAW_RADIUS + MOUSE_RADIUS,
});

export const pawView = (paw: Paw, tick: number): PawView => {
  const age = pawAge(paw, tick);
  return {
    id: paw.id,
    side: paw.side,
    y: paw.y,
    phase: pawPhase(age),
    age,
    remaining: PAW_TOTAL - age,
    head: pawHead(paw, tick),
  };
};

/** Steps between two paws, shrinking as the leading seat nears the finish. */
export const pawGap = (scores: PerSeat<number>): number => {
  const lead = Math.min(1, Math.max(scores.p1, scores.p2) / PAW_GAP_FULL_AT);
  return Math.round(PAW_GAP_EARLY - (PAW_GAP_EARLY - PAW_GAP_LATE) * lead);
};

/** Paw `index`: side and height come only from the seed, never from where the mice are. */
export const makePaw = (seed: number, index: number, born: number): Paw => ({
  id: index,
  side: unit(seed, index, 0) < 0.5 ? "left" : "right",
  y: Math.round(PAW_MIN_Y + unit(seed, index, 1) * (PAW_MAX_Y - PAW_MIN_Y)),
  born,
  hit: [],
});

export interface PawSpawn {
  readonly paws: readonly Paw[];
  readonly pawIndex: number;
  readonly nextPawAt: number;
}

/** Drops finished paws and starts a new one when it is due and fewer than two are out. */
export const advancePaws = (
  paws: readonly Paw[],
  pawIndex: number,
  nextPawAt: number,
  tick: number,
  seed: number,
  scores: PerSeat<number>,
): PawSpawn => {
  const live = paws.filter((paw) => pawAlive(paw, tick));
  if (tick < nextPawAt || live.length >= PAW_MAX_ALIVE) return { paws: live, pawIndex, nextPawAt };
  return {
    paws: [...live, makePaw(seed, pawIndex, tick)],
    pawIndex: pawIndex + 1,
    nextPawAt: tick + pawGap(scores),
  };
};

const touches = (mouse: Mouse, head: Cheese): boolean =>
  Math.hypot(mouse.x - head.x, mouse.y - head.y) < PAW_RADIUS + MOUSE_RADIUS;

/** Dazes each mouse the paw heads touch (once per paw) and records who was hit. */
export const applyPawHits = (
  paws: readonly Paw[],
  mice: PerSeat<Mouse>,
  tick: number,
): { paws: readonly Paw[]; mice: PerSeat<Mouse> } => {
  let next = mice;
  const updated = paws.map((paw) => {
    const head = pawHead(paw, tick);
    if (head === null) return paw;
    const hit: Seat[] = [...paw.hit];
    for (const seat of ["p1", "p2"] as const) {
      if (hit.includes(seat) || !touches(next[seat], head)) continue;
      hit.push(seat);
      next = { ...next, [seat]: { ...next[seat], dazed: DAZE_STEPS } };
    }
    return hit.length === paw.hit.length ? paw : { ...paw, hit };
  });
  return { paws: updated, mice: next };
};
