import type { LapResult } from "@city-racer/core";

export const STORAGE_KEY = "games.city_racer.v1";

export type QualitySetting = "auto" | "high" | "low";

export interface Saved {
  /** Best lap with its splits, by circuit id. */
  best: Record<string, LapResult>;
  quality: QualitySetting;
  autoGas: boolean;
}

export type Store = Pick<Storage, "getItem" | "setItem">;

export const defaults = (): Saved => ({ best: {}, quality: "auto", autoGas: true });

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

/** What was saved, with anything missing or broken replaced by its default. */
export function load(store: Store | undefined): Saved {
  const saved = defaults();
  try {
    const raw = JSON.parse(store?.getItem(STORAGE_KEY) ?? "null") as Partial<Saved> | null;
    if (raw?.quality === "high" || raw?.quality === "low") saved.quality = raw.quality;
    if (typeof raw?.autoGas === "boolean") saved.autoGas = raw.autoGas;
    for (const [id, lap] of Object.entries(raw?.best ?? {})) if (isLap(lap)) saved.best[id] = lap;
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
