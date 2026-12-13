import { useEffect, useState } from "preact/hooks";
import type { Profile } from "../state/profile";
import type { GameSettings } from "../state/settings";
import type { Signal } from "../state/signal";
import { useApp } from "./env";

export const useSignalValue = <T>(signal: Signal<T>): T => {
  const [value, setValue] = useState<T>(signal.get());
  useEffect(() => {
    setValue(signal.get());
    return signal.subscribe(setValue);
  }, [signal]);
  return value;
};

export const useProfile = (): Profile => useSignalValue(useApp().services.profile.signal);

export const useSettings = (): GameSettings => useSignalValue(useApp().services.settings.signal);
