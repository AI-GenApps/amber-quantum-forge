import { MAX_ENEMY_UNITS, MAX_GATES } from "../constants";

/** A hand-rolled schema for `Level` data: every problem found, as readable strings (empty = valid). */

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const int = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;

const GATE_ZONE = [420, 1300] as const;

const checkGate = (g: unknown, index: number, errors: string[]): void => {
  const at = `gates[${index}]`;
  if (!isObject(g)) {
    errors.push(`${at} must be an object`);
    return;
  }
  if (!int(g.kind, 0, 4)) errors.push(`${at}.kind must be 0..4`);
  const kind = g.kind as number;
  if (kind === 0 && !int(g.n, 2, 4)) errors.push(`${at}.n of a multiplier must be 2..4`);
  if ((kind === 1 || kind === 2) && !int(g.n, 1, 60))
    errors.push(`${at}.n of a pool must be 1..60`);
  if ((kind === 3 || kind === 4) && g.n !== 0) errors.push(`${at}.n must be 0 for this kind`);
  if (!int(g.y, GATE_ZONE[0], GATE_ZONE[1])) errors.push(`${at}.y must be in the gate zone`);
  if (!int(g.x0, 0, 1000) || !int(g.x1, 0, 1000)) errors.push(`${at} x range must be 0..1000`);
  else if (g.x1 - g.x0 < 160 || g.x1 - g.x0 > 460) errors.push(`${at} width must be 160..460`);
  if (!int(g.tint, -1, 1)) errors.push(`${at}.tint must be -1, 0 or 1`);
  if (!int(g.amp, 0, 200)) errors.push(`${at}.amp must be 0..200`);
  else if (g.amp > 0) {
    if (!int(g.period, 240, 720)) errors.push(`${at}.period must be 240..720`);
    else if (!int(g.phase, 0, g.period - 1)) errors.push(`${at}.phase must be below the period`);
    if (int(g.x0, 0, 1000) && int(g.x1, 0, 1000) && (g.x0 - g.amp < 0 || g.x1 + g.amp > 1000)) {
      errors.push(`${at} leaves the arena while moving`);
    }
  } else if (g.period !== 0 || g.phase !== 0)
    errors.push(`${at} static gates have period 0 and phase 0`);
};

/** Returns every schema violation of a level (campaign or generated). */
export const validateLevel = (input: unknown): string[] => {
  const errors: string[] = [];
  if (!isObject(input)) return ["level must be an object"];
  const l = input;
  if (!int(l.id, 0, 60)) errors.push("id must be 0..60");
  if (!int(l.world, 1, 4)) errors.push("world must be 1..4");
  for (const key of ["boss", "tint", "shield"] as const) {
    if (typeof l[key] !== "boolean") errors.push(`${key} must be a boolean`);
  }
  if (!int(l.towerHits, 1, 5000)) errors.push("towerHits must be 1..5000");
  if (!int(l.par, 600, 10_800)) errors.push("par must be 600..10800 ticks");
  if (!Array.isArray(l.phases) || l.phases.length > 3) errors.push("phases must list at most 3");
  else {
    l.phases.forEach((p, i) => {
      if (!int(p, 1, 99)) errors.push(`phases[${i}] must be 1..99`);
      else if (i > 0 && p >= ((l.phases as number[])[i - 1] ?? 0))
        errors.push("phases must descend");
    });
  }
  if (!Array.isArray(l.gates) || l.gates.length > MAX_GATES) {
    errors.push(`gates must list at most ${MAX_GATES}`);
  } else {
    for (const [i, g] of l.gates.entries()) checkGate(g, i, errors);
  }
  if (!Array.isArray(l.barriers) || l.barriers.length > 4)
    errors.push("barriers must list at most 4");
  else {
    l.barriers.forEach((b, i) => {
      if (
        !isObject(b) ||
        !int(b.y, GATE_ZONE[0], GATE_ZONE[1]) ||
        !int(b.x0, 0, 1000) ||
        !int(b.x1, 0, 1000) ||
        (b.x1 as number) <= (b.x0 as number)
      ) {
        errors.push(`barriers[${i}] is not a valid block`);
      }
    });
  }
  if (!Array.isArray(l.waves) || l.waves.length === 0 || l.waves.length > 40) {
    errors.push("waves must list 1..40");
  } else {
    const phases = Array.isArray(l.phases) ? l.phases.length : 0;
    let total = 0;
    l.waves.forEach((w, i) => {
      const at = `waves[${i}]`;
      if (!isObject(w)) {
        errors.push(`${at} must be an object`);
        return;
      }
      if (!int(w.at, 0, 10_800)) errors.push(`${at}.at must be 0..10800`);
      if (!int(w.type, 0, 3)) errors.push(`${at}.type must be 0..3`);
      if (!int(w.count, 1, MAX_ENEMY_UNITS * 2)) errors.push(`${at}.count must be 1..400`);
      else total += w.count;
      if (!int(w.spacing, 0, 600)) errors.push(`${at}.spacing must be 0..600`);
      if (!int(w.x0, 0, 1000) || !int(w.x1, 0, 1000) || w.x1 < w.x0)
        errors.push(`${at} x range is invalid`);
      if (!int(w.phase, 0, phases)) errors.push(`${at}.phase must be 0..${phases}`);
      if (!int(w.burrow, 0, 2)) errors.push(`${at}.burrow must be 0..2`);
    });
    if (total > 900) errors.push("too many enemies in total");
    if (!l.waves.some((w) => isObject(w) && w.phase === 0))
      errors.push("a level needs a wave from the start");
  }
  return errors;
};
