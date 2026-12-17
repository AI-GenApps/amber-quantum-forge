import {
  type AccountLinker,
  type ArcadeOnline,
  createArcadeOnline,
  type FetchLike,
  type OnlineConfig,
  readOnlineConfig,
} from "@web-games/arcade-online";
import { core, highestCleared, type Save, totalStars } from "@web-games/crowd-cannon-core";
import type { Services } from "../save/services";
import { crowdCannonMerge, unionSave } from "./merge";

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
 * The shared online client: cloud save (the core progress record only), daily result queue,
 * leaderboard and account. The local profile stays the source of truth; the cloud only adds to
 * it, so a failed or refused sync never costs the player anything.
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
        // Union with what is there now: a battle won while the sync ran must not be overwritten.
        const written = services.update((profile) => {
          const progress = unionSave(profile.progress, save);
          // A second device that restores levels from the cloud skips the first-run intro.
          const onboarded = profile.prefs.onboarded || highestCleared(progress) > 0;
          return { ...profile, progress, prefs: { ...profile.prefs, onboarded } };
        });
        await services.flush();
        // What was agreed with the cloud: the cloud copy as applied to this device (its own
        // switches kept), not the union. Progress that this device holds on top of it (play that
        // landed while the request was on its way) is not in the cloud and must go up next.
        return { ...save, settings: written.progress.settings };
      },
      // The cloud copy as it is, for a device that changed nothing since the last sync: the union
      // above would refund coins spent on the other device. Only this device's switches stay.
      adopt: async (save) => {
        const written = services.update((profile) => {
          const progress = { ...save, settings: profile.progress.settings };
          const onboarded = profile.prefs.onboarded || highestCleared(progress) > 0;
          return { ...profile, progress, prefs: { ...profile.prefs, onboarded } };
        });
        await services.flush();
        // Exactly what was taken from the cloud, plus this device's own switches.
        return written.progress;
      },
      validate: core.validateSave,
      merge: crowdCannonMerge,
      progressOf: totalStars,
      summarize: (save) => `${totalStars(save)} stars, ${save.coins} coins`,
    },
    onWipeLocal: async () => {
      await services.reset();
      options.onWiped?.();
    },
  });
