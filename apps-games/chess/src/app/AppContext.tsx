import type {
  AudioManager,
  Haptics,
  Lifecycle,
  Motion,
  Router,
  ShareContent,
  ShareResult,
} from "@web-games/kit";
import { createContext } from "preact";
import { useContext } from "preact/hooks";
import type { Announcer } from "../a11y/announcer";
import type { Feedback } from "../feedback/feedback";
import type { AppIconApi } from "../native/appIcon";
import type { OnlineServices } from "../online/service";
import type { Services } from "../services";
import type { Routes } from "./routes";

export interface Timing {
  aiDelayMs(strength: number): number;
  replyDelayMs: number;
  solutionStepMs: number;
  wait(ms: number): Promise<void>;
  nowMs(): number;
  every(run: () => void, ms: number): () => void;
}

export interface AppEnv {
  services: Services;
  online: OnlineServices;
  router: Router<Routes>;
  motion: Motion;
  lifecycle: Pick<Lifecycle, "onPause" | "onResume" | "onBack" | "setupDisplay">;
  audio: AudioManager;
  haptics: Haptics;
  feedback: Feedback;
  appIcons: AppIconApi;
  announcer: Announcer;
  timing: Timing;
  share(content: ShareContent): Promise<ShareResult>;
  boot(onProgress: (fraction: number) => void): Promise<void>;
  exitApp(): void;
}

export const AppContext = createContext<AppEnv | null>(null);

export const useApp = (): AppEnv => {
  const env = useContext(AppContext);
  if (env === null) throw new Error("AppContext is missing");
  return env;
};
