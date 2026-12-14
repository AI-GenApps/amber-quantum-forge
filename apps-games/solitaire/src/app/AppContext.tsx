import type { AudioManager, Haptics, Router, ShareResult } from "@web-games/kit";
import { createContext } from "preact";
import { useContext } from "preact/hooks";
import type { Announcer } from "../a11y/announcer";
import type { OnlineServices } from "../online";
import type { Feedback } from "../services/feedback";
import type { DeviceStore } from "../state/device";
import type { ProfileStore } from "../state/profile";
import type { Routes } from "./routes";

export interface AppEnv {
  readonly profile: ProfileStore;
  /** Device-only preferences (the master mute). Never synced with the account. */
  readonly device: DeviceStore;
  readonly router: Router<Routes>;
  readonly audio: AudioManager;
  readonly haptics: Haptics;
  readonly feedback: Feedback;
  readonly announcer: Announcer;
  /** Optional online features; `online.configured` is false when this build has none. */
  readonly online: OnlineServices;
  /** Wall clock in ms since the epoch; injected so tests can fix the date. */
  readonly now: () => number;
  /** Uniform random in [0, 1); injected so deals are testable. */
  readonly random: () => number;
  readonly systemReducedMotion: () => boolean;
  readonly share: (content: { title?: string; text?: string }) => Promise<ShareResult>;
}

const Context = createContext<AppEnv | null>(null);

export const AppProvider = Context.Provider;

export const useEnv = (): AppEnv => {
  const env = useContext(Context);
  if (!env) throw new Error("AppProvider is missing");
  return env;
};
