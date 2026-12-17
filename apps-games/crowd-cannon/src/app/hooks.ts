import { useEffect, useState } from "preact/hooks";
import { settingsOf, type UiSettings } from "../save/actions";
import type { Profile } from "../save/profile";
import type { Signal } from "../state/signal";
import { useApp } from "./AppContext";

const useSignalValue = <T>(signal: Signal<T>): T => {
  const [value, setValue] = useState<T>(signal.get());
  useEffect(() => {
    setValue(signal.get());
    return signal.subscribe(setValue);
  }, [signal]);
  return value;
};

export const useProfile = (): Profile => useSignalValue(useApp().services.profile);

export const useSettings = (): UiSettings => settingsOf(useProfile());

/** The player's switch or the system setting. */
export const useReducedMotion = (): boolean => {
  const env = useApp();
  return useSettings().reducedMotion || env.systemReducedMotion();
};
