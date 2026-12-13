import {
  type AccountLinker,
  type ArcadeOnline,
  createArcadeOnline,
  type FetchLike,
  type GuestIdentity,
  type OnlineConfig,
  readOnlineConfig,
} from "@web-games/arcade-online";
import { core } from "@web-games/tide-tiles-core";
import type { Services } from "../services";
import { mergeSaves, progressOf, summarize } from "./merge";

export interface OnlineOptions {
  /** Defaults to the `VITE_*` build variables. Without them online play is off and invisible. */
  readonly config?: OnlineConfig;
  readonly fetch?: FetchLike;
  readonly now?: () => number;
  /** Tests only: a scripted Firebase identity and Apple/Google linker. */
  readonly identity?: GuestIdentity;
  readonly linker?: AccountLinker;
}

/** A daily board played to the end: the date and the core's encoded swipes. */
export interface DailyResult {
  readonly date: string;
  readonly moves: string;
}

/** What the game session tells the online layer; the call is fire and forget. */
export interface OnlineHooks {
  /** A run ended (a daily board carries its result): submit it, then sync the save. */
  runEnded(daily: DailyResult | null): void;
}

/**
 * The online client of this game: the local save slot stays the source of truth and the cloud copy
 * only replaces it through `store` (a merged or cloud save). Safe without config or network.
 */
export const createOnline = (services: Services, options: OnlineOptions = {}): ArcadeOnline =>
  createArcadeOnline({
    gameId: core.gameId,
    config: options.config ?? readOnlineConfig(import.meta.env),
    storage: services.adapter,
    fetch: options.fetch ?? ((input, init) => globalThis.fetch(input, init)),
    now: options.now ?? (() => Date.now()),
    save: {
      saveVersion: core.saveVersion,
      load: async () => services.save.get(),
      store: async (next) => {
        services.save.update(() => next);
        await services.save.flush();
      },
      validate: core.validateSave,
      merge: mergeSaves,
      progressOf,
      summarize,
    },
    onWipeLocal: () => services.resetProgress(),
    ...(options.identity ? { identity: options.identity } : {}),
    ...(options.linker ? { linker: options.linker } : {}),
  });

const quiet = (task: Promise<unknown>): void => {
  task.catch(() => undefined);
};

export const onlineHooks = (online: ArcadeOnline): OnlineHooks => ({
  runEnded(daily) {
    if (!online.configured) return;
    quiet(
      (async () => {
        if (daily !== null) await online.daily.submit(daily.date, daily.moves);
        await online.afterGame();
      })(),
    );
  },
});

/** Reads the profile, syncs and flushes queued results; never throws and never delays play. */
export const startOnline = (online: ArcadeOnline): void => {
  if (online.configured) quiet(online.start());
};

export const resumeOnline = (online: ArcadeOnline): void => {
  if (online.configured) quiet(online.resume());
};
