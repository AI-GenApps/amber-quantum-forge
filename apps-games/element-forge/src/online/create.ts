import {
  type AccountLinker,
  type ArcadeOnline,
  createArcadeOnline,
  type FetchLike,
  type GuestIdentity,
  readOnlineConfig,
} from "@web-games/arcade-online";
import { core, type Save } from "@web-games/element-forge-core";
import type { StorageAdapter } from "@web-games/kit";
import type { AppStore } from "../state/store";
import { emptyAppSave } from "../state/types";
import { mergeProfiles, summarizeProfile } from "./merge";

/** The `VITE_*` values (`import.meta.env`, or a plain object in tests). */
export type OnlineEnv = Readonly<Record<string, string | boolean | undefined>>;

export interface GameOnlineOptions {
  readonly env: OnlineEnv;
  readonly adapter: StorageAdapter;
  readonly store: AppStore;
  readonly fetch?: FetchLike;
  readonly now?: () => number;
  /** Tests only: a fake Firebase identity and account linker. */
  readonly identity?: GuestIdentity;
  readonly linker?: AccountLinker;
}

/** Erases this device's progress (the player ticked "also erase on this device"). */
const wipeLocal = (store: AppStore): void =>
  store.update((save) => ({ ...emptyAppSave(), onboarded: save.onboarded }));

/**
 * The game's online services for `gameId "element-forge"`. The local save stays the source of
 * truth: cloud sync reads and replaces only its `profile` (the core `Save`). Touches no network
 * until `start()`, and does nothing at all when the `VITE_*` config is missing.
 */
export const createGameOnline = (options: GameOnlineOptions): ArcadeOnline => {
  const { store } = options;
  return createArcadeOnline<Save>({
    gameId: core.gameId,
    config: readOnlineConfig(options.env),
    storage: options.adapter,
    fetch: options.fetch ?? ((input, init) => globalThis.fetch(input, init)),
    now: options.now ?? (() => Date.now()),
    save: {
      saveVersion: core.saveVersion,
      load: async () => store.get().profile,
      store: async (profile) => store.update((save) => ({ ...save, profile })),
      validate: core.validateSave,
      merge: mergeProfiles,
      summarize: summarizeProfile,
    },
    onWipeLocal: () => wipeLocal(store),
    ...(options.identity ? { identity: options.identity } : {}),
    ...(options.linker ? { linker: options.linker } : {}),
  });
};
