import type { ArcadeOnline } from "@web-games/arcade-online";
import type {
  AudioManager,
  Haptics,
  Lifecycle,
  PlayablesRuntime,
  PlaygamaRuntime,
  Router,
  ShareContent,
  ShareResult,
} from "@web-games/kit";
import { createContext } from "preact";
import { useContext } from "preact/hooks";
import type { Announcer } from "../a11y/announcer";
import type { Feedback } from "../feedback/feedback";
import type { Services } from "../state/services";
import type { Routes } from "./routes";

export interface AppEnv {
  services: Services;
  /** Sign-in, cloud save and leaderboard; `online.configured` is false without `VITE_*` values. */
  online: ArcadeOnline;
  router: Router<Routes>;
  lifecycle: Pick<Lifecycle, "onPause" | "onResume" | "onBack">;
  audio: Pick<AudioManager, "syncSettings" | "installUnlock" | "suspend" | "resume">;
  haptics: Pick<Haptics, "syncSettings">;
  feedback: Feedback;
  announcer: Announcer;
  /** Settings or the system ask for reduced motion. */
  reducedMotion(): boolean;
  share(content: ShareContent): Promise<ShareResult>;
  /** Loads sounds and anything else that must be ready before the first screen. */
  prepare(): Promise<void>;
  version: string;
  playables?: PlayablesRuntime;
  playgama?: PlaygamaRuntime | null;
}

export const AppContext = createContext<AppEnv | null>(null);
export const PlayablesPauseContext = createContext(false);

export const useApp = (): AppEnv => {
  const env = useContext(AppContext);
  if (env === null) throw new Error("AppContext is missing");
  return env;
};

export const usePlayablesPaused = (): boolean => useContext(PlayablesPauseContext);
