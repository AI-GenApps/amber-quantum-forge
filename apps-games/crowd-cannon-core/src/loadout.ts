import { BASE_INTEGRITY, CHAMPION_COUNT, GLIM_BASE_HP } from "./constants";
import type { Loadout, Stats } from "./types";

/**
 * Fire interval in tenths of a tick for fire level 0..10 (`game-design.md` section 4): 10 ticks
 * down to 5 in half-tick steps, so every purchase makes the horn faster.
 */
export const FIRE_INTERVALS = [100, 95, 90, 85, 80, 75, 70, 65, 60, 55, 50] as const;

export const MAX_TRACK_LEVEL = 10;
export const MAX_BUILDING_LEVEL = 5;

export const EMPTY_LOADOUT: Loadout = {
  fire: 0,
  hp: 0,
  crowd: 0,
  charge: 0,
  champion: 0,
  forge: 0,
  muster: 0,
  spire: 0,
  wall: 0,
  chrono: 0,
  beacon: 0,
};

/** The fixed shared loadout of the daily challenge (the champion is added per day). */
export const DAILY_LOADOUT: Loadout = { ...EMPTY_LOADOUT, fire: 4, hp: 2, crowd: 3, charge: 3 };

const LOADOUT_KEYS = Object.keys(EMPTY_LOADOUT) as (keyof Loadout)[];

const within = (value: unknown, max: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max;

/** True for a loadout whose every number is an integer inside its range. */
export const isLoadout = (value: unknown): value is Loadout => {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return LOADOUT_KEYS.every((key) => {
    const max =
      key === "champion"
        ? CHAMPION_COUNT
        : key === "forge" ||
            key === "muster" ||
            key === "spire" ||
            key === "wall" ||
            key === "chrono" ||
            key === "beacon"
          ? MAX_BUILDING_LEVEL
          : MAX_TRACK_LEVEL;
    return within(record[key], max);
  });
};

/** Starting crowd at tick 0 (Muster Hall adds 1 per level). */
export const startCrowdOf = (load: Loadout): number => 6 + 2 * load.crowd + load.muster;

/** The derived numbers of a loadout (all integers). `parBase` is the level's par in ticks. */
export const statsOf = (load: Loadout, parBase: number): Stats => ({
  fireInterval: FIRE_INTERVALS[load.fire] ?? 100,
  fireBonus: 2 * load.forge,
  glimHp: GLIM_BASE_HP + 2 * load.hp,
  startCrowd: startCrowdOf(load),
  chargeMul: 100 + 8 * load.charge + 3 * load.spire,
  maxIntegrity: BASE_INTEGRITY + load.wall,
  parTicks: Math.floor((parBase * (100 + 3 * load.chrono)) / 100),
  champion: load.champion,
});
