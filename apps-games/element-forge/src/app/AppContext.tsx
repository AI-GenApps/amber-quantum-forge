import type { Haptics, Lifecycle, Router, shareContent } from "@web-games/kit";
import type { ComponentType } from "preact";
import { createContext } from "preact";
import { useContext } from "preact/hooks";
import type { Announcer } from "../a11y/announcer";
import type { Feedback } from "../feedback/feedback";
import type { SettingsApi } from "../state/settings";
import type { AppStore } from "../state/store";
import type { Routes } from "./routes";

/** Everything the screens need from the outside world. Tests build one with fakes. */
export interface AppEnv {
  readonly store: AppStore;
  readonly settings: SettingsApi;
  readonly router: Router<Routes>;
  readonly feedback: Feedback;
  readonly haptics?: Haptics;
  readonly announcer: Announcer;
  readonly lifecycle?: Lifecycle;
  readonly now: () => Date;
  /** A fresh 32-bit seed for a classic game. */
  readonly randomSeed: () => number;
  readonly share: typeof shareContent;
  /** Reads storage and settings; resolves when the first screen can render. */
  readonly boot: () => Promise<void>;
  readonly exitApp?: () => void;
  /**
   * Seam for the online milestone (G4): an "Account" entry shown in settings. Left undefined in G2,
   * which hides the entry completely.
   */
  readonly AccountEntry?: ComponentType;
}

export const AppContext = createContext<AppEnv | null>(null);

export const useApp = (): AppEnv => {
  const env = useContext(AppContext);
  if (!env) throw new Error("AppContext is missing");
  return env;
};
