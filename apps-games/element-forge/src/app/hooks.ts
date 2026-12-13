import { utcToday } from "../state/progress";
import type { ViewSettings } from "../state/settings";
import { useSignal } from "../state/signal";
import type { AppSave } from "../state/types";
import { useApp } from "./AppContext";

/** The app save, live: the component re-renders on every change. */
export const useAppSave = (): AppSave => useSignal(useApp().store.signal);

export const useViewSettings = (): ViewSettings => useSignal(useApp().settings.signal);

/** Today's UTC date key. Read at render time, so a screen reopened after midnight sees the new day. */
export const useToday = (): string => utcToday(useApp().now());
