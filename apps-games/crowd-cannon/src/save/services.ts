import { utcDateOf } from "@web-games/arcade-contract";
import {
  createDefaultAdapter,
  createSaveStore,
  type SaveStore,
  type StorageAdapter,
} from "@web-games/kit";
import { createSignal, type Signal } from "../state/signal";
import { type Profile, profileSchema } from "./profile";

export interface Clock {
  now(): number;
}

const systemClock: Clock = { now: () => Date.now() };

export interface Services {
  readonly adapter: StorageAdapter;
  readonly clock: Clock;
  readonly profile: Signal<Profile>;
  readonly store: SaveStore<Profile>;
  /** The UTC date of the daily challenge that is open right now. */
  today(): string;
  /** Loads the profile. Call once before showing a screen. */
  start(): Promise<void>;
  /** Replaces the profile and writes it; writes are queued so the last one wins. */
  update(change: (profile: Profile) => Profile): Profile;
  /** Resolves when every queued write reached storage. */
  flush(): Promise<void>;
  /** Wipes all progress (the player confirmed). */
  reset(): Promise<void>;
}

export interface ServiceOptions {
  readonly adapter?: StorageAdapter;
  readonly clock?: Clock;
}

export const createServices = (options: ServiceOptions = {}): Services => {
  const adapter = options.adapter ?? createDefaultAdapter();
  const clock = options.clock ?? systemClock;
  const store = createSaveStore(adapter, profileSchema);
  const profile = createSignal<Profile>(profileSchema.defaults());
  let writing: Promise<unknown> = Promise.resolve();
  const write = (value: Profile): void => {
    writing = writing.then(() => store.save(value)).catch(() => undefined);
  };
  return {
    adapter,
    clock,
    profile,
    store,
    today: () => utcDateOf(clock.now()),
    async start() {
      const loaded = await store.load();
      profile.set(loaded.data);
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
    },
  };
};
