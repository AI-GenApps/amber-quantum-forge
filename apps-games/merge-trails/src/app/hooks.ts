import type { Settings } from "@web-games/kit";
import { useEffect, useState } from "preact/hooks";
import type { Profile } from "../save/profile";
import type { Signal } from "../state/signal";
import { type Palette, paletteFor } from "../theme/palette";
import { useApp } from "./AppContext";

export const useSignalValue = <T>(signal: Signal<T>): T => {
  const [value, setValue] = useState<T>(signal.get());
  useEffect(() => {
    setValue(signal.get());
    return signal.subscribe(setValue);
  }, [signal]);
  return value;
};

export const useProfile = (): Profile => useSignalValue(useApp().services.profile);

export const useSettings = (): Readonly<Settings> => {
  const { settings } = useApp().services;
  const [value, setValue] = useState<Readonly<Settings>>(settings.get());
  useEffect(() => {
    setValue(settings.get());
    return settings.subscribe(setValue);
  }, [settings]);
  return value;
};

export const useReducedMotion = (): boolean => {
  const env = useApp();
  const settings = useSettings();
  return settings.reducedMotion || env.systemReducedMotion();
};

export const usePalette = (): Palette => {
  const profile = useProfile();
  const settings = useSettings();
  return paletteFor(profile.colourBlind, settings.highContrast);
};
