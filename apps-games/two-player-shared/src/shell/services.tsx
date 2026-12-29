import type { Lifecycle, Router, StorageAdapter } from "@web-games/kit";
import type { Clock } from "@web-games/two-player-core";
import { createContext } from "preact";
import { useContext } from "preact/hooks";
import type { CatalogFilter, GameEntry } from "../catalog";
import type { Feel } from "../feel";
import type { FrameScheduler } from "../loop";
import { type Favourites, favouritesSchema } from "./favourites";
import type { Routes } from "./routes";
import { type AppSettings, settingsSchema } from "./settings";
import { createStore, type Store } from "./store";
import { scoreboardSchema, type Tally } from "./tally";

/** Where the players left the Games tab, so coming back from a game does not lose their place. */
export interface LobbyPlace {
  filter: CatalogFilter;
  query: string;
  scrollTop: number;
}

export interface AppServices {
  played?: (slug: string) => void;
  savePlayer?: (value: import("@repo/duo-protocol").Profile, revision: number) => Promise<boolean>;
  playerRevision?: () => number;
  Appearance?: import("preact").ComponentType;
  SettingsExtras?: import("preact").ComponentType;
  ProfileSettings?: import("preact").ComponentType;
  ResultAction?: import("preact").ComponentType<{ slug: string }>;
  Motion?: import("preact").ComponentType<{ screen: keyof Routes; reduced: boolean }>;
  prepareArt?: (slug: string) => Promise<void>;
  Showcase?: import("preact").ComponentType;
  Arena?: import("preact").ComponentType;
  arenaCover?: (slug: string) => string | undefined;
  cover?: (slug: string) => string | undefined;
  router: Router<Routes>;
  restoreSearchFocus?: boolean;
  beginSearch?: () => void;
  search?: (open: boolean) => void;
  guard?: () => void;
  activePath?: () => string;
  updatePlace?: () => void;
  settings: Store<AppSettings>;
  scoreboard: Store<Tally>;
  favourites: Store<Favourites>;
  lobby: LobbyPlace;
  /** The next "Surprise us" game. */
  surprise: (games: readonly GameEntry[]) => GameEntry | null;
  feel: Feel;
  lifecycle: Pick<Lifecycle, "onPause" | "onResume" | "onBack">;
  /** The real games, as listed on the home screen. */
  games: readonly GameEntry[];
  /** Developer-only games for exercising the shell; empty in a production build. */
  sandbox: readonly GameEntry[];
  /** Whether the system asks for less motion. */
  systemReducedMotion: () => boolean;
  /** Clock and frame scheduler for the game loop; the real ones unless a test steps time itself. */
  frames?: { clock?: Clock; schedule?: FrameScheduler };
}

export const createStores = (adapter: StorageAdapter) => ({
  settings: createStore(adapter, settingsSchema),
  scoreboard: createStore(adapter, scoreboardSchema),
  favourites: createStore(adapter, favouritesSchema),
});

export const ServicesContext = createContext<AppServices | null>(null);

export const useServices = (): AppServices => {
  const services = useContext(ServicesContext);
  if (!services) throw new Error("useServices: no ServicesContext provider above this component");
  return services;
};

/** Effective reduced-motion: the player's switch or the system preference. */
export const effectiveReducedMotion = (services: AppServices, settings: AppSettings): boolean =>
  settings.reducedMotion || services.systemReducedMotion();
