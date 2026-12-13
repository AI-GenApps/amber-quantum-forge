import { useEffect } from "preact/hooks";
import type { AppEnv } from "../app/AppContext";
import { useApp } from "../app/AppContext";
import { useSignalValue } from "../app/hooks";
import { createDefaultTrainingApi, type TrainingApi } from "../online/net/training-api";
import type { OnlineServices } from "../online/service";
import type { ChessStore } from "../save/store";
import { createTrainingSync, type SyncState, type TrainingSync } from "./sync";

type SyncEnv = Pick<AppEnv, "online" | "services" | "lifecycle">;

const apis = new WeakMap<OnlineServices, TrainingApi>();
const syncs = new WeakMap<ChessStore, TrainingSync>();

/** The two training calls over the app's online session (guest or linked account). */
export const trainingApiFor = (online: OnlineServices): TrainingApi => {
  const known = apis.get(online);
  if (known !== undefined) return known;
  const api = createDefaultTrainingApi(online.auth);
  apis.set(online, api);
  return api;
};

/** Tests and other wiring hand in their own client; it replaces the default for that session. */
export const provideTrainingApi = (online: OnlineServices, api: TrainingApi): void => {
  apis.set(online, api);
};

const deviceOffline = (): boolean => typeof navigator !== "undefined" && navigator.onLine === false;

/**
 * The one upload queue of an app run. The first call also arms the retries: when the app comes
 * back to the foreground, when the browser reports the network, and once right away.
 */
export const trainingSyncFor = (env: SyncEnv): TrainingSync => {
  const { store } = env.services;
  const known = syncs.get(store);
  if (known !== undefined) return known;
  const sync = createTrainingSync({
    store,
    api: trainingApiFor(env.online),
    configured: env.online.configured,
    isOffline: deviceOffline,
  });
  syncs.set(store, sync);
  const retry = (): void => void sync.flush();
  env.lifecycle.onResume(retry);
  if (typeof window !== "undefined") window.addEventListener("online", retry);
  retry();
  return sync;
};

/** Mount this where the app is certain to be running (Home) so a queued result goes out. */
export const useTrainingSyncStart = (): void => {
  const env = useApp();
  // biome-ignore lint/correctness/useExhaustiveDependencies: arms once per store
  useEffect(() => void trainingSyncFor(env), [env.services.store]);
};

export const useSyncState = (): SyncState => {
  const env = useApp();
  return useSignalValue(trainingSyncFor(env).state);
};
