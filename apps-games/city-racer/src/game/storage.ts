import type { Difficulty, LapResult, RaceMode } from "@city-racer/core";
import { isRoute, type RouteId } from "./routes";

export const STORAGE_KEY = "games.city_racer.v1";

export type QualitySetting = "auto" | "high" | "medium" | "low";

/** The best place and the best total time, which may come from different races. */
export interface RaceBest {
  place: number;
  time: number;
}

export interface Saved {
  /** Best lap with its splits, by circuit id. Time trial only. */
  best: Record<string, LapResult>;
  /** By circuit id, then difficulty. */
  races: Record<string, Partial<Record<Difficulty, RaceBest>>>;
  mode: RaceMode;
  difficulty: Difficulty;
  route: RouteId;
  quality: QualitySetting;
  autoGas: boolean;
  /** Say when to brake and turn for the sharp corners. */
  cornerSigns: boolean;
  /** Brake for them without being asked. */
  autoBrake: boolean;
  sound: boolean;
}

/** What the Settings screen changes. */
export type Setting = "quality" | "autoGas" | "cornerSigns" | "autoBrake" | "sound" | "route";

export type Store = Pick<Storage, "getItem" | "setItem">;

const DIFFICULTIES: readonly Difficulty[] = ["easy", "medium", "hard"];

export const defaults = (): Saved => ({
  best: {},
  races: {},
  mode: "race",
  difficulty: "easy",
  route: "harbor-loop",
  quality: "auto",
  autoGas: true,
  cornerSigns: true,
  autoBrake: false,
  sound: true,
});

const isLap = (value: unknown): value is LapResult => {
  const lap = value as LapResult | null;
  return (
    !!lap &&
    Number.isFinite(lap.time) &&
    lap.time > 0 &&
    Array.isArray(lap.splits) &&
    lap.splits.every((s) => Number.isFinite(s))
  );
};

const isBest = (value: unknown): value is RaceBest => {
  const best = value as RaceBest | null;
  return !!best && Number.isInteger(best.place) && best.place >= 1 && best.time > 0;
};

/** What was saved, with anything missing or broken replaced by its default. */
export function load(store: Store | undefined): Saved {
  const saved = defaults();
  try {
    const raw = JSON.parse(store?.getItem(STORAGE_KEY) ?? "null") as Partial<Saved> | null;
    if (raw?.quality === "high" || raw?.quality === "medium" || raw?.quality === "low")
      saved.quality = raw.quality;
    if (raw?.mode === "race" || raw?.mode === "trial") saved.mode = raw.mode;
    if (raw?.difficulty && DIFFICULTIES.includes(raw.difficulty)) saved.difficulty = raw.difficulty;
    if (isRoute(raw?.route)) saved.route = raw.route;
    if (typeof raw?.autoGas === "boolean") saved.autoGas = raw.autoGas;
    if (typeof raw?.cornerSigns === "boolean") saved.cornerSigns = raw.cornerSigns;
    if (typeof raw?.sound === "boolean") saved.sound = raw.sound;
    if (typeof raw?.autoBrake === "boolean") saved.autoBrake = raw.autoBrake;
    for (const [id, lap] of Object.entries(raw?.best ?? {})) if (isLap(lap)) saved.best[id] = lap;
    for (const [id, levels] of Object.entries(raw?.races ?? {}))
      for (const difficulty of DIFFICULTIES) {
        const best = (levels as Saved["races"][string] | null)?.[difficulty];
        if (!isBest(best)) continue;
        saved.races[id] = { ...saved.races[id], [difficulty]: best };
      }
  } catch (error) {
    console.warn("Saved data could not be read; starting fresh", error);
  }
  return saved;
}

export function save(store: Store | undefined, saved: Saved): void {
  try {
    store?.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch (error) {
    console.warn("Could not save on this device", error);
  }
}

/** The browser's storage, or nothing where it is blocked. */
export function deviceStore(): Store | undefined {
  try {
    return window.localStorage;
  } catch (error) {
    console.warn("Storage is blocked; nothing will be saved", error);
    return undefined;
  }
}
