import { utcDateOf } from "@web-games/arcade-contract";
import {
  createDefaultAdapter,
  createSaveStore,
  createSettingsStore,
  type SaveStore,
  type SettingsStore,
  type StorageAdapter,
} from "@web-games/kit";
import { type Profile, profileSchema } from "../save/profile";
import { createSignal, type Signal } from "../state/signal";

export const GAME_KEY = "merge-trails";

export interface Clock {
  now(): number;
  /** A number in [0, 1); seeds endless runs. */
  random(): number;
}

export const systemClock: Clock = { now: () => Date.now(), random: () => Math.random() };

export interface Services {
  readonly adapter: StorageAdapter;
  readonly clock: Clock;
  readonly profile: Signal<Profile>;
  readonly settings: SettingsStore;
  /** The UTC date of the daily board that is open right now. */
  today(): string;
  /** Loads the profile and the settings. Call once before showing a screen. */
  start(): Promise<void>;
  /** Replaces the profile and writes it; writes are queued so the last one wins. */
  update(change: (profile: Profile) => Profile): Profile;
  /** Resolves when every queued write reached storage. */
  flush(): Promise<void>;
  /** Wipes progress and settings (the player confirmed). */
  reset(): Promise<void>;
  readonly store: SaveStore<Profile>;
}

export interface ServiceOptions {
  readonly adapter?: StorageAdapter;
  readonly clock?: Clock;
}

export const createServices = (options: ServiceOptions = {}): Services => {
  const adapter = options.adapter ?? createDefaultAdapter();
  const clock = options.clock ?? systemClock;
  const store = createSaveStore(adapter, profileSchema);
  const settings = createSettingsStore(adapter, GAME_KEY);
  const profile = createSignal<Profile>(profileSchema.defaults());
  let writing: Promise<unknown> = Promise.resolve();
  const write = (value: Profile): void => {
    writing = writing.then(() => store.save(value)).catch(() => undefined);
  };
  return {
    adapter,
    clock,
    profile,
    settings,
    store,
    today: () => utcDateOf(clock.now()),
    async start() {
      const loaded = await store.load();
      profile.set(loaded.data);
      await settings.load();
    },
    update(change) {
      const next = change(profile.get());
      profile.set(next);
      write(next);
      return next;
    },
    flush: async () => {
      await writing;
    },
    async reset() {
      await writing;
      profile.set(await store.reset());
      await settings.reset();
    },
  };
};
