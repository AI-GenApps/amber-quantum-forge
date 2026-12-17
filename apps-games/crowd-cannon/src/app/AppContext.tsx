import type { ArcadeOnline } from "@web-games/arcade-online";
import type { AudioManager, Haptics, Lifecycle, Router } from "@web-games/kit";
import { createContext } from "preact";
import { useContext } from "preact/hooks";
import type { Announcer } from "../a11y/announcer";
import type { MountArena } from "../arena/types";
import type { TestHook } from "../dev/testHook";
import type { Feedback } from "../feedback/feedback";
import type { Portal } from "../portal";
import type { Services } from "../save/services";
import type { Routes } from "./routes";

/** Schedules a callback for the next frame and returns the function that cancels it. */
type FrameScheduler = (callback: (nowMs: number) => void) => () => void;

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
  readonly mount: MountArena;
  readonly frames: FrameScheduler;
  /** System "reduce motion" preference. */
  readonly systemReducedMotion: () => boolean;
  /** Present only in a portal build: the web portal's SDK adapter. */
  readonly portal?: Portal;
  /** Present only in tests and dev builds: lets a script read and drive the running battle. */
  readonly hook?: TestHook;
  /** True in dev builds and with `?perf=1`: shows the frame-time overlay. */
  readonly showPerf: boolean;
}

export const AppContext = createContext<AppEnv | null>(null);

export const useApp = (): AppEnv => {
  const env = useContext(AppContext);
  if (!env) throw new Error("useApp needs an <AppContext.Provider>");
  return env;
};
