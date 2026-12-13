import {
  createDefaultAdapter,
  createSettingsStore,
  type Settings,
  type SettingsStore,
  type StorageAdapter,
} from "@web-games/kit";
import { utcDateKey } from "./daily/daily";
import { metaSchema } from "./save/meta";
import { saveSchema } from "./save/schema";
import { createSlot, type Slot } from "./save/store";
import type { Meta, Save } from "./save/types";
import { createSignal, type Signal } from "./state/signal";

export interface Services {
  readonly adapter: StorageAdapter;
  readonly save: Slot<Save>;
  readonly meta: Slot<Meta>;
  readonly settings: SettingsStore;
  /** The kit settings as a signal so views re-render. */
  readonly settingsView: Signal<Settings>;
  /** The current time (injectable so tests can move the clock). */
  now(): Date;
  /** Today's UTC date key. */
  today(): string;
  /** A fresh seed for an endless run. */
  randomSeed(): number;
  start(): Promise<void>;
  flush(): Promise<void>;
  /** Forgets all progress (best scores, daily history, run); settings stay. */
  resetProgress(): Promise<void>;
}

export interface ServiceOptions {
  readonly adapter?: StorageAdapter;
  readonly now?: () => Date;
  readonly seed?: () => number;
  readonly delayMs?: number;
}

export const createServices = (options: ServiceOptions = {}): Services => {
  const adapter = options.adapter ?? createDefaultAdapter();
  const now = options.now ?? (() => new Date());
  const save = createSlot(adapter, saveSchema, options.delayMs);
  const meta = createSlot(adapter, metaSchema, options.delayMs);
  const settings = createSettingsStore(adapter, "tide-tiles");
  const settingsView = createSignal<Settings>(settings.get());
  settings.subscribe((next) => settingsView.set(next));
  return {
    adapter,
    save,
    meta,
    settings,
    settingsView,
    now,
    today: () => utcDateKey(now()),
    randomSeed: options.seed ?? (() => Math.floor(Math.random() * 0x1_0000_0000)),
    async start() {
      await Promise.all([save.load(), meta.load(), settings.load()]);
      settingsView.set(settings.get());
    },
    async flush() {
      await Promise.all([save.flush(), meta.flush()]);
    },
    async resetProgress() {
      const kept = meta.get();
      await Promise.all([save.reset(), meta.reset()]);
      meta.update((m) => ({
        ...m,
        onboarded: kept.onboarded,
        colourBlind: kept.colourBlind,
        showNumbers: kept.showNumbers,
      }));
    },
  };
};
