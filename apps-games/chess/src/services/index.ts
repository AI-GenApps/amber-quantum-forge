import { createDefaultAdapter, type SettingsStore, type StorageAdapter } from "@web-games/kit";
import { type ChessStore, createChessStore } from "../save/store";
import { type ChessState, createChessState, type TodayFn } from "../state/chess-state";
import { type Clock, systemClock, todayFrom } from "./clock";
import { createGameSettings } from "./settings";

export interface Services {
  readonly adapter: StorageAdapter;
  readonly store: ChessStore;
  readonly state: ChessState;
  readonly settings: SettingsStore;
  readonly today: TodayFn;
  start(): Promise<void>;
  reset(): Promise<void>;
}

export interface ServiceOptions {
  readonly adapter?: StorageAdapter;
  readonly clock?: Clock;
  readonly delayMs?: number;
}

export const createServices = (options: ServiceOptions = {}): Services => {
  const adapter = options.adapter ?? createDefaultAdapter();
  const today = todayFrom(options.clock ?? systemClock);
  const store = createChessStore(
    adapter,
    options.delayMs === undefined ? {} : { delayMs: options.delayMs },
  );
  const state = createChessState(store, today);
  const settings = createGameSettings(adapter, store);
  return {
    adapter,
    store,
    state,
    settings,
    today,
    async start() {
      await store.load();
      await settings.load();
      state.refreshOnOpen();
    },
    async reset() {
      await store.reset();
      await settings.load();
    },
  };
};

export { type Clock, systemClock, todayFrom } from "./clock";
export { createGameSettings, kitPart, settingsView } from "./settings";
