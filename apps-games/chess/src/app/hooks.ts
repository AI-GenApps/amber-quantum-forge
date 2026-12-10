import { useEffect, useState } from "preact/hooks";
import type { ChessSave } from "../save/types";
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

export const useSave = (): ChessSave => useSignalValue(useApp().services.state.save);

export const useSettingsView = () => useSave().settings;
