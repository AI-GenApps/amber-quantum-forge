import type {
  AudioManager,
  Haptics,
  Lifecycle,
  Motion,
  PlayablesRuntime,
  PlaygamaRuntime,
  Router,
  ShareContent,
  ShareResult,
} from "@web-games/kit";
import { type ComponentChildren, createContext } from "preact";
import { useContext, useEffect, useRef, useState } from "preact/hooks";
import type { FeedbackBus } from "../feedback/events";
import { sheetEnter } from "../motion/presets";
import type { Services } from "../services";
import type { Routes } from "./routes";

export interface AppEnv {
  services: Services;
  router: Router<Routes>;
  motion: Motion;
  lifecycle: Pick<Lifecycle, "onPause" | "onResume" | "onBack">;
  audio: AudioManager;
  haptics: Haptics;
  /** Screens emit events here; the subscriber turns them into sound, haptics and motion. */
  feedback: FeedbackBus;
  share(content: ShareContent): Promise<ShareResult>;
  /** Fonts, theme, images and saves; reports a 0 to 1 fraction. */
  boot(onProgress: (fraction: number) => void): Promise<void>;
  exitApp(): void;
  playables?: PlayablesRuntime;
  playgama?: PlaygamaRuntime | null;
}

export const AppContext = createContext<AppEnv | null>(null);
export const PlayablesPauseContext = createContext(false);

export function useApp(): AppEnv {
  const env = useContext(AppContext);
  if (env === null) throw new Error("AppContext is missing");
  return env;
}

export function usePlayablesPaused(): boolean {
  return useContext(PlayablesPauseContext);
}

export function AppProviders({ env, children }: { env: AppEnv; children: ComponentChildren }) {
  const [paused, setPaused] = useState(env.playables?.paused ?? false);
  useEffect(() => env.playables?.subscribePaused(setPaused), [env.playables]);
  return (
    <AppContext.Provider value={env}>
      <PlayablesPauseContext.Provider value={paused}>{children}</PlayablesPauseContext.Provider>
    </AppContext.Provider>
  );
}

/**
 * Closes the open sheet when the Android back button is pressed, and plays the sheet sound and
 * entrance when it opens. The callback is kept in a ref so
 * the interceptor keeps its place in the stack when the parent re-renders.
 */
export function useSheetBack(open: boolean, onClose: () => void): void {
  const { router, feedback, motion } = useApp();
  const latest = useRef(onClose);
  latest.current = onClose;
  useEffect(() => {
    if (!open) return;
    feedback.emit("sheet-open");
    const sheets = document.querySelectorAll<HTMLElement>(".wg-sheet");
    const top = sheets[sheets.length - 1];
    if (top) void sheetEnter(motion, top);
  }, [open, feedback, motion]);
  useEffect(() => {
    if (!open) return undefined;
    return router.pushBackInterceptor(() => {
      latest.current();
      return true;
    });
  }, [router, open]);
}
