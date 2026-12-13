import type { StorageAdapter } from "@web-games/kit";
import type { ProfileStore } from "../state/profile";
import { readOnlineConfig } from "./config";
import { createOnline, type OnlineServices } from "./service";

export type { OnlineServices } from "./service";

/** The real wiring: browser `fetch`, `VITE_*` config. Touches no network (and loads no Firebase) until used. */
export const createDefaultOnline = (
  storage: StorageAdapter,
  profileStore: ProfileStore,
  now: () => number,
  env: Readonly<Record<string, string | boolean | undefined>> = import.meta.env,
): OnlineServices =>
  createOnline({
    config: readOnlineConfig(env),
    storage,
    profileStore,
    fetch: (input, init) => globalThis.fetch(input, init),
    now,
    schedule: (run, delayMs) => {
      const timer = setTimeout(run, delayMs);
      return () => clearTimeout(timer);
    },
  });
