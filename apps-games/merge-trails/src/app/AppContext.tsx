import type { ArcadeOnline } from "@web-games/arcade-online";
import type {
  AudioManager,
  Haptics,
  Lifecycle,
  Router,
  ShareContent,
  ShareResult,
} from "@web-games/kit";
import { createContext } from "preact";
import { useContext } from "preact/hooks";
import type { Announcer } from "../a11y/announcer";
import type { Feedback } from "../feedback/feedback";
import type { Services } from "../services";
import type { Routes } from "./routes";

/** Everything the screens may touch, built once in `main.tsx` (and by tests with fakes). */
export interface AppEnv {
  readonly services: Services;
  /** Sign-in, cloud save and leaderboard; `online.configured` is false without env config. */
  readonly online: ArcadeOnline;
  readonly router: Router<Routes>;
  readonly lifecycle: Pick<Lifecycle, "onPause" | "onBack" | "onResume">;
  readonly audio: Pick<AudioManager, "syncSettings" | "suspend" | "resume" | "installUnlock">;
  readonly haptics: Pick<Haptics, "syncSettings">;
  readonly feedback: Feedback;
  readonly announcer: Announcer;
  readonly share: (content: ShareContent) => Promise<ShareResult>;
  readonly exitApp: () => void;
  /** System "reduce motion" preference. */
  readonly systemReducedMotion: () => boolean;
}

export const AppContext = createContext<AppEnv | null>(null);

export const useApp = (): AppEnv => {
  const env = useContext(AppContext);
  if (!env) throw new Error("useApp needs an <AppContext.Provider>");
  return env;
};
