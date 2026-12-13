import type { ArcadeOnline } from "@web-games/arcade-online";
import type {
  AudioManager,
  Haptics,
  Lifecycle,
  Motion,
  Router,
  StorageAdapter,
  shareContent,
} from "@web-games/kit";
import { createContext } from "preact";
import { useContext } from "preact/hooks";
import type { Announcer } from "../a11y/announcer";
import type { Feedback } from "../feedback/events";
import type { Session } from "../game/session";
import type { Profile } from "../save/profile";
import type { SettingsController } from "../settings/settings";
import type { Signal } from "../state/signal";
import type { Routes } from "./routes";

export interface AppEnv {
  readonly adapter: StorageAdapter;
  readonly profile: Profile;
  readonly settings: SettingsController;
  readonly session: Session;
  readonly router: Router<Routes>;
  readonly motion: Motion;
  readonly audio: Pick<AudioManager, "installUnlock" | "syncSettings" | "addBuffer" | "play">;
  readonly haptics: Pick<Haptics, "syncSettings">;
  readonly feedback: Feedback;
  readonly lifecycle: Lifecycle;
  /** Sign-in, cloud save, daily results and leaderboard; `configured` is false without `VITE_*`. */
  readonly online: ArcadeOnline;
  readonly announcer: Announcer;
  /** The message of the toast on screen, or null. */
  readonly toast: Signal<{ id: number; message: string } | null>;
  readonly share: typeof shareContent;
  /** Milliseconds since the epoch; tests pin it. */
  readonly now: () => number;
  /** The current UTC date, `YYYY-MM-DD`. */
  readonly today: () => string;
  readonly exitApp: () => void;
  /** Loads settings and progress; resolves with the screen to start on. */
  boot(): Promise<"onboarding" | "home">;
  /** Art files by slot id (tests pass their own); defaults to the bundled files. */
  readonly files?: ReadonlyMap<string, string> | undefined;
}

export const AppContext = createContext<AppEnv | null>(null);

export const useApp = (): AppEnv => {
  const env = useContext(AppContext);
  if (!env) throw new Error("useApp needs an AppContext provider");
  return env;
};
