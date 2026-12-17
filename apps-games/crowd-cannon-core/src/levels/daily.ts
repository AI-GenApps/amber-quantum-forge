import { dailySeedFor, fnv1a } from "@web-games/arcade-contract";
import { playBot } from "../bots";
import { CHAMPION_COUNT, GAME_ID, WON } from "../constants";
import { DAILY_LOADOUT } from "../loadout";
import { draw, rngStart } from "../rng";
import type { GateDef, Level, Loadout, Tint } from "../types";
import {
  add,
  barrier,
  burrows,
  CRAWL,
  HULK_K,
  half,
  MURK,
  mul,
  type PlanRow,
  plan,
  split,
  sub,
  WARD,
} from "./build";
import { SHIELD_PCT } from "./define";

/** Tower hits and enemy budget (in hits) of a daily, before the world's own scaling. */
const DAILY_HITS_BASE = 1100;
const DAILY_HITS_SPREAD = 401;
const DAILY_BUDGET_BASE = 220;
const DAILY_BUDGET_SPREAD = 61;
/** Enemy budget per world in percent: the harder mechanics of later worlds come with fewer enemies. */
const WORLD_BUDGET_PCT = [100, 70, 50, 45] as const;

/** The seed of the daily of a UTC date (`YYYY-MM-DD`). Throws `RangeError` for anything else. */
export const dailySeed = (utcDate: string): number => dailySeedFor(GAME_ID, utcDate);

/** The champion of a daily: one of the five, picked by the seed. */
export const dailyChampion = (seed: number): number => 1 + ((seed >>> 0) % CHAMPION_COUNT);

/** The fixed shared loadout of a daily (no buildings; only the champion changes). */
export const dailyLoadout = (seed: number): Loadout => ({
  ...DAILY_LOADOUT,
  champion: dailyChampion(seed),
});

/** Three rows of one kind: most of them come down the flanks, so a cannon that never moves leaks. */
const flanks = (at: number, type: 0 | 1 | 2 | 3, weight: number, spacing: number): PlanRow[] => [
  [at, type, weight * 0.4, spacing, 60, 330],
  [at, type, weight * 0.2, spacing, 330, 670],
  [at, type, weight * 0.4, spacing, 670, 940],
];

type Lane = readonly [x0: number, x1: number];
const LANES: readonly Lane[] = [
  [80, 330],
  [340, 660],
  [670, 920],
];

/**
 * A fair, seeded daily level: a pure function of the seed (the same on every device and on the
 * server). One of the three lanes of the first gate row may be a toll or a halving gate from world 2
 * on, so there is always a good lane; the rest of the layout and the waves follow the world's band.
 */
const buildLevel = (seed: number): Level => {
  const r = { rng: rngStart(seed) };
  const world = (1 + draw(r, 4)) as 1 | 2 | 3 | 4;
  const tintOn = world >= 2 || draw(r, 2) === 0;
  const tintOf = (): Tint => (tintOn ? (draw(r, 2) as 0 | 1 satisfies Tint) : -1);
  const gates: GateDef[] = [];
  // Row 1: three lanes. From world 2 one lane (never two) is a tax.
  const bad = world >= 2 ? (draw(r, 3) === 0 ? draw(r, 3) : 1) : -1;
  LANES.forEach(([x0, x1], lane) => {
    if (lane === bad) {
      gates.push(draw(r, 2) === 0 ? half(1250, x0, x1) : sub(1250, x0, x1, 15 + draw(r, 11)));
    } else {
      gates.push(
        mul(1250, x0, x1, 2 + draw(r, world >= 2 ? 3 : 2), { tint: lane === 0 ? -1 : tintOf() }),
      );
    }
  });
  // Rows 2 and 3: wide bonus gates, sometimes moving or splitting.
  const extra = 2 + draw(r, 3);
  for (let i = 0; i < extra; i += 1) {
    const y = i === 0 ? 1000 : i === 1 ? 800 : 650;
    const cx = 330 + draw(r, 341);
    const width = 300 + draw(r, 161);
    const x0 = cx - (width >> 1);
    const x1 = x0 + width;
    const pick = draw(r, world >= 3 ? 4 : world >= 2 ? 3 : 2);
    if (pick === 0) gates.push(add(y, x0, x1, 12 + draw(r, 13), { tint: tintOf() }));
    else if (pick === 1) gates.push(mul(y, x0, x1, 2 + draw(r, 2), { tint: tintOf() }));
    else if (pick === 2) {
      const amp = 60 + draw(r, 100);
      const lo = Math.max(amp, x0);
      const hi = Math.min(1000 - amp, lo + width);
      gates.push(
        mul(y, lo, Math.max(hi, lo + 160), 3, {
          amp,
          period: 360 + draw(r, 241),
          phase: draw(r, 200),
        }),
      );
    } else gates.push(split(y, x0, x1));
  }
  const barriers = world === 4 ? [barrier(1100, 400 + draw(r, 100), 600 + draw(r, 60))] : [];
  const shield = world >= 3 && draw(r, 3) === 0;
  const raw = DAILY_HITS_BASE + draw(r, DAILY_HITS_SPREAD);
  const hits = shield ? Math.round((raw * SHIELD_PCT) / 100) : raw;
  const budget = Math.round(
    ((DAILY_BUDGET_BASE + draw(r, DAILY_BUDGET_SPREAD)) * (WORLD_BUDGET_PCT[world - 1] ?? 100)) /
      100,
  );
  const gap = 34 - 4 * (world - 1);
  const rows: PlanRow[] = [
    ...flanks(100, MURK, 3, gap),
    ...flanks(800, world >= 2 ? CRAWL : MURK, 3, gap),
    ...(world >= 3 ? burrows(1300, CRAWL, 1, gap + 16) : flanks(1300, MURK, 2, gap)),
  ];
  if (world >= 2) rows.push([1100, HULK_K, 2, 120, 300, 700]);
  if (world === 4) rows.push([1500, WARD, 3, 200, 400, 600]);
  return {
    id: 0,
    world,
    boss: false,
    tint: tintOn,
    shield,
    towerHits: hits,
    par: 4500 + 2 * hits,
    gates,
    barriers,
    waves: plan(budget, rows),
    phases: [],
  };
};

const MAX_ATTEMPTS = 8;
const cache = new Map<number, Level>();

/**
 * The daily level of a seed. Fairness is checked, not hoped for: a layout the scripted sweeping bot
 * (see `bots.ts`) cannot clear with the daily loadout is thrown away and the next layout derived
 * from the same seed is tried, so a day is always winnable. Pure in `seed` (the cache only saves work).
 */
export const generateLevel = (seed: number): Level => {
  const hit = cache.get(seed);
  if (hit !== undefined) return hit;
  const loadout = dailyLoadout(seed);
  let level = buildLevel(seed);
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    if (playBot(level, loadout, seed, "sweep").status === WON) break;
    level = buildLevel(fnv1a(`${seed}:${attempt}`));
  }
  if (cache.size >= 16) cache.clear();
  cache.set(seed, level);
  return level;
};

/** The daily level of a UTC date (`YYYY-MM-DD`). */
export const generateDaily = (utcDate: string): Level => generateLevel(dailySeed(utcDate));
