import {
  type AccountLinker,
  type ArcadeOnline,
  createArcadeOnline,
  type FetchLike,
  type GuestIdentity,
  readOnlineConfig,
} from "@web-games/arcade-online";
import { core, type Save } from "@web-games/hex-hive-core";
import type { StorageAdapter } from "@web-games/kit";
import type { Profile } from "../save/profile";
import { mergeHexSaves, summarizeSave } from "./merge";

export type OnlineEnv = Readonly<Record<string, string | boolean | undefined>>;

export interface GameOnlineOptions {
  readonly adapter: StorageAdapter;
  readonly profile: Profile;
  readonly now: () => number;
  /** Erases what is left of the game in progress in memory after "also erase on this device". */
  readonly onWipe?: () => void;
  /** The `VITE_*` values; the Vite build environment unless a test passes its own. */
  readonly env?: OnlineEnv;
  readonly fetch?: FetchLike;
  readonly identity?: GuestIdentity;
  readonly linker?: AccountLinker;
}

/**
 * The online client for Hex Hive: the shared arcade client over the local profile. The local save
 * stays the source of truth; the cloud copy only replaces it through `profile.applySave`. Without
 * `VITE_*` configuration the result has `configured === false` and does nothing at all.
 */
export const createGameOnline = (options: GameOnlineOptions): ArcadeOnline => {
  const { profile } = options;
  return createArcadeOnline<Save>({
    gameId: core.gameId,
    config: readOnlineConfig(options.env ?? import.meta.env),
    storage: options.adapter,
    fetch: options.fetch ?? ((url, init) => globalThis.fetch(url, init)),
    now: options.now,
    identity: options.identity,
    linker: options.linker,
    save: {
      saveVersion: core.saveVersion,
      load: async () => profile.get().save,
      store: async (save) => {
        profile.applySave(save);
        await profile.flush();
      },
      validate: core.validateSave,
      merge: mergeHexSaves,
      progressOf: (save) => save.gamesPlayed,
      summarize: summarizeSave,
    },
    onWipeLocal: async () => {
      options.onWipe?.();
      await profile.reset();
    },
  });
};
