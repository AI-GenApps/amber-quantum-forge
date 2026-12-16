import type { Fish, Hook, Jelly, Pond } from "./types";

export const HALF_WIDTH = 195;
export const DEPTH = 480;
export const FISH_TOP = 0.25 * DEPTH;
export const FISH_BOTTOM = 0.9 * DEPTH;
export const MAX_FISH = 6;
export const SMALL_RADIUS = 16;
export const BIG_RADIUS = 26;
export const JELLY_RADIUS = 24;
export const JELLY_SPEED = 25;
export const HOOK_RADIUS = 6;
/** Fish speed range in pt per second. */
export const FISH_SPEED_MIN = 40;
export const FISH_SPEED_MAX = 90;
/** A caught or lost fish is replaced after 0.8 s. */
export const RESPAWN_TICKS = 48;
export const BIG_SHARE = 0.25;

export const AIM_AMPLITUDE = (50 * Math.PI) / 180;
export const AIM_CYCLES_PER_SECOND = 0.7;
export const CAST_SPEED = 420 / 60;
export const RETURN_SPEED = 260 / 60;
export const LOCKOUT_TICKS = 48;
export const SMALL_NEED = 8;
export const BIG_NEED = 16;

/** A deterministic number in [0, 1) from three integers (a small integer hash). */
export const unit = (a: number, b: number, c: number): number => {
  let h = (a ^ Math.imul(b + 1, 0x9e3779b1) ^ Math.imul(c + 1, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};

export const radiusOf = (fish: Pick<Fish, "big">): number => (fish.big ? BIG_RADIUS : SMALL_RADIUS);

/** The swing angle at a step: a pendulum across plus and minus 50 degrees. */
export const aimAngle = (tick: number, swing: number): number =>
  AIM_AMPLITUDE * Math.sin((2 * Math.PI * AIM_CYCLES_PER_SECOND * (tick + swing)) / 60);

/** How far a cast at `angle` flies: to the far end of the pond or its side wall. */
export const reachOf = (angle: number): number => {
  const side = Math.abs(Math.sin(angle));
  const far = DEPTH / Math.cos(angle);
  return side < 1e-9 ? far : Math.min(far, HALF_WIDTH / side);
};

export const hookPoint = (angle: number, r: number): { x: number; y: number } => ({
  x: r * Math.sin(angle),
  y: r * Math.cos(angle),
});

/** The n-th fish of a pond's school. Fish 0 to 5 are already swimming; later ones swim in from a side. */
export const makeFish = (base: number, n: number, entering: boolean): Fish => {
  const big = unit(base, n, 1) < BIG_SHARE;
  const dir = unit(base, n, 2) < 0.5 ? 1 : -1;
  const speed = FISH_SPEED_MIN + (FISH_SPEED_MAX - FISH_SPEED_MIN) * unit(base, n, 3);
  const y = FISH_TOP + (FISH_BOTTOM - FISH_TOP) * unit(base, n, 4);
  const r = radiusOf({ big });
  const x = entering
    ? -dir * (HALF_WIDTH + r + 2)
    : -HALF_WIDTH + 2 * HALF_WIDTH * unit(base, n, 5);
  return { id: n, x, y, vx: dir * speed, big };
};

const makeJelly = (base: number, j: number): Jelly => {
  const span = HALF_WIDTH - JELLY_RADIUS;
  return {
    x: -span + 2 * span * unit(base, j, 11),
    y: FISH_TOP + (FISH_BOTTOM - FISH_TOP) * unit(base, j, 12),
    vx: (unit(base, j, 13) < 0.5 ? 1 : -1) * JELLY_SPEED,
  };
};

export const idleHook: Hook = { phase: "aim", angle: 0, r: 0, lockUntil: 0, caught: null };

/** A pond at the start: the same school and jellyfish for every pond built from the same base. */
export const makePond = (base: number): Pond => ({
  fish: Array.from({ length: MAX_FISH }, (_, n) => makeFish(base, n, false)),
  jelly: Array.from({ length: unit(base, 0, 99) < 0.5 ? 1 : 2 }, (_, j) => makeJelly(base, j)),
  respawns: [],
  made: MAX_FISH,
  hook: idleHook,
});

const left = (fish: Fish): boolean =>
  Math.abs(fish.x) > HALF_WIDTH + radiusOf(fish) + 4 && fish.x * fish.vx > 0;

/** Moves fish and jellyfish one step; fish that swam out are replaced after 0.8 s. */
export const drift = (pond: Pond, tick: number): Pond => {
  const moved = pond.fish.map((fish) => ({ ...fish, x: fish.x + fish.vx / 60 }));
  const gone = moved.filter(left).length;
  const span = HALF_WIDTH - JELLY_RADIUS;
  const jelly = pond.jelly.map((j) => {
    const x = j.x + j.vx / 60;
    return Math.abs(x) > span
      ? { ...j, x: Math.sign(x) * (2 * span - Math.abs(x)), vx: -j.vx }
      : { ...j, x };
  });
  const respawns = [...pond.respawns, ...Array.from({ length: gone }, () => tick + RESPAWN_TICKS)];
  return { ...pond, fish: moved.filter((fish) => !left(fish)), jelly, respawns };
};

/** Swims in the replacements that are due. */
export const restock = (pond: Pond, base: number, tick: number): Pond => {
  const due = pond.respawns.filter((at) => at <= tick).length;
  if (due === 0) return pond;
  const fresh = Array.from({ length: due }, (_, i) => makeFish(base, pond.made + i, true));
  return {
    ...pond,
    fish: [...pond.fish, ...fresh],
    respawns: pond.respawns.filter((at) => at > tick),
    made: pond.made + due,
  };
};

export const touches = (x: number, y: number, ox: number, oy: number, radius: number): boolean =>
  Math.hypot(x - ox, y - oy) <= radius + HOOK_RADIUS;
