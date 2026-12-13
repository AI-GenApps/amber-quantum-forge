import {
  type AccountLinker,
  type ArcadeOnline,
  createArcadeOnline,
  type FetchLike,
  type GuestIdentity,
  readOnlineConfig,
} from "@web-games/arcade-online";
import { GAME_ID, SAVE_VERSION, type Save, validateSave } from "@web-games/drop-fuse-core";
import type { Services } from "../state/services";
import { mergeSaves, summarizeSave } from "./merge";

export type EnvValues = Readonly<Record<string, string | boolean | undefined>>;

export interface GameOnlineOptions {
  readonly services: Services;
  /** The `VITE_*` values (`import.meta.env`); anything missing leaves online features off. */
  readonly env: EnvValues;
  /** Replaced by tests; the app uses the browser's `fetch`. */
  readonly fetch?: FetchLike;
  readonly now?: () => number;
  readonly identity?: GuestIdentity;
  readonly linker?: AccountLinker;
}

/**
 * The only place the game touches the network layer. The local save stays the source of truth:
 * the cloud copy only replaces it through `store`, after `mergeSaves` decided so.
 */
export const createGameOnline = (options: GameOnlineOptions): ArcadeOnline => {
  const { services } = options;
  return createArcadeOnline<Save>({
    gameId: GAME_ID,
    config: readOnlineConfig(options.env),
    storage: services.adapter,
    fetch: options.fetch ?? ((url, init) => fetch(url, init)),
    now: options.now ?? Date.now,
    identity: options.identity,
    linker: options.linker,
    save: {
      saveVersion: SAVE_VERSION,
      load: async () => services.profile.get().save,
      store: async (save) => {
        services.profile.update((profile) => ({ ...profile, save }));
        await services.profile.flush();
      },
      validate: validateSave,
      merge: mergeSaves,
      progressOf: (save) => save.gamesPlayed,
      summarize: summarizeSave,
    },
    onWipeLocal: () => services.resetProgress(),
  });
};
