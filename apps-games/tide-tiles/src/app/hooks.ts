import type { Settings } from "@web-games/kit";
import { useEffect, useState } from "preact/hooks";
import type { Meta, Save } from "../save/types";
import type { Signal } from "../state/signal";
import { useApp } from "./AppContext";

export const useSignalValue = <T>(signal: Signal<T>): T => {
  const [value, setValue] = useState<T>(signal.get());
  useEffect(() => {
    setValue(signal.get());
    return signal.subscribe(setValue);
  }, [signal]);
  return value;
};

export const useSave = (): Save => useSignalValue(useApp().services.save.signal);
export const useMeta = (): Meta => useSignalValue(useApp().services.meta.signal);

export interface SettingsView extends Settings {
  readonly colourBlind: boolean;
  readonly showNumbers: boolean;
}

/** Kit settings (sound, haptics, reduced motion, high contrast) joined with the app's own two switches. */
export const useSettings = (): SettingsView => {
  const { services } = useApp();
  const kit = useSignalValue(services.settingsView);
  const meta = useMeta();
  return { ...kit, colourBlind: meta.colourBlind, showNumbers: meta.showNumbers };
};
