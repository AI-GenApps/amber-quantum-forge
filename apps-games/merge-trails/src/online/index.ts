import {
  type AccountLinker,
  type ArcadeOnline,
  createArcadeOnline,
  type FetchLike,
  type OnlineConfig,
  readOnlineConfig,
} from "@web-games/arcade-online";
import { core, mergeSaves, progressOf, type Save, totalStars } from "@web-games/merge-trails-core";
import type { Services } from "../services";
import { mergeTrailsSave } from "./merge";

export { reportFinished } from "./report";

export interface OnlineOptions {
  /** The `VITE_*` values; absent or incomplete means "not configured" and no online UI shows. */
  readonly config?: OnlineConfig;
  readonly fetch: FetchLike;
  readonly now?: () => number;
  /** Called after "also erase on this device": the app returns to its first screen. */
  readonly onWiped?: () => void;
  /** Tests only: the sign-in seam (Firebase is built from the config otherwise). */
  readonly identity?: { idToken(forceRefresh?: boolean): Promise<string> };
  /** Tests only: Apple and Google sign-in, given together with `identity`. */
  readonly linker?: AccountLinker;
}

/** The config of this build, read from `import.meta.env` (never throws). */
export const configFromEnv = (): OnlineConfig =>
  readOnlineConfig(import.meta.env as unknown as Record<string, string | boolean | undefined>);

/**
 * The shared online client for Merge Trails: cloud save (progress record only), daily result
 * queue, leaderboard and account. The local profile stays the source of truth; the cloud only adds
 * to it, so a failed or refused sync never costs the player anything.
 */
export const createOnline = (services: Services, options: OnlineOptions): ArcadeOnline =>
  createArcadeOnline<Save>({
    gameId: core.gameId,
    config: options.config ?? readOnlineConfig({}),
    storage: services.adapter,
    fetch: options.fetch,
    now: options.now ?? (() => Date.now()),
    identity: options.identity,
    linker: options.linker,
    save: {
      saveVersion: core.saveVersion,
      load: async () => services.profile.get().progress,
      store: async (save) => {
        // Union with what is there now: a level won while the sync ran must not be overwritten.
        services.update((profile) => ({
          ...profile,
          progress: mergeSaves(profile.progress, save),
        }));
        await services.flush();
        // The cloud copy is what was agreed. Progress this device holds on top of it (play that
        // landed while the request was on its way) is not in the cloud and must go up next.
        return save;
      },
      // The cloud copy as it is, for a device that changed nothing since the last sync: the union
      // above would refund what the other device spent or undo what it changed.
      adopt: async (save) => {
        services.update((profile) => ({ ...profile, progress: save }));
        await services.flush();
        return save;
      },
      validate: core.validateSave,
      merge: mergeTrailsSave,
      progressOf,
      summarize: (save) => `${totalStars(save)} stars, ${save.endless.games} endless runs`,
    },
    onWipeLocal: async () => {
      await services.reset();
      options.onWiped?.();
    },
  });
