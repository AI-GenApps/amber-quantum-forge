import type { ArcadeOnline } from "@web-games/arcade-online";
import type { Haptics, Lifecycle, Motion, Router, ShareContent, ShareResult } from "@web-games/kit";
import { createContext } from "preact";
import { useContext } from "preact/hooks";
import type { Announcer } from "../a11y/announcer";
import type { Feedback } from "../feedback/feedback";
import type { Synth } from "../feedback/synth";
import type { Session } from "../game/session";
import type { Services } from "../services";
import type { Routes } from "./routes";

export interface Timing {
  after(ms: number, run: () => void): () => void;
}

export const realTiming: Timing = {
  after(ms, run) {
    const handle = setTimeout(run, ms);
    return () => clearTimeout(handle);
  },
};

export interface AppEnv {
  services: Services;
  /** Sign-in, cloud save, daily leaderboard; inert (and its UI hidden) without config. */
  online: ArcadeOnline;
  session: Session;
  router: Router<Routes>;
  motion: Motion;
  lifecycle: Pick<Lifecycle, "onPause" | "onResume" | "onBack" | "setupDisplay">;
  synth: Synth;
  haptics: Haptics;
  feedback: Feedback;
  announcer: Announcer;
  timing: Timing;
  /** True when the player or the system asks for reduced motion. */
  reducedMotion(): boolean;
  share(content: ShareContent): Promise<ShareResult>;
  boot(): Promise<void>;
  exitApp(): void;
}

export const AppContext = createContext<AppEnv | null>(null);

export const useApp = (): AppEnv => {
  const env = useContext(AppContext);
  if (env === null) throw new Error("AppContext is missing");
  return env;
};
